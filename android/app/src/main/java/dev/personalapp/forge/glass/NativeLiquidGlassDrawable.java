package dev.personalapp.forge.glass;

import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Canvas;
import android.graphics.ColorFilter;
import android.graphics.PixelFormat;
import android.graphics.Rect;
import android.graphics.RenderEffect;
import android.graphics.RenderNode;
import android.graphics.RuntimeShader;
import android.graphics.drawable.Drawable;
import android.os.Build;
import android.util.Log;
import android.view.View;

/**
 * FMV native adapter extracted from Lunaxy V140 Lab 4; broader parameter range and host interface.
 * Android-native optical experiment. Same-frame host display lists -> padded cropped
 * GPU layer -> AGSL refraction -> normal Android children. The PC shader's rounded SDF,
 * channel-separated samples, and Lume's Snell-style edge profile are adapted to pixel space.
 * This is not a direct WebGL renderer port. No screen readback, bitmap polling, or recursive capture.
 */
public final class NativeLiquidGlassDrawable extends Drawable {
    public static final String[] KEYS = {"thickness","index","travel","dispersion","highlight","tint","rimWidth","fresnel","angle","opposite","hue","saturation","softness","darkEdge","glint","frostRadius"};
    public static final String[] LABELS = {"玻璃厚度","折射率","折射距离","RGB 色散","高光强度","染色浓度","白边宽度","菲涅尔反射","光照角度","对侧高光","玻璃色相","染色饱和度","微柔化","暗边强度","细边反光","背景雾化 / 清晰度"};
    public static final float[] DEFAULT = {20f,1.40f,28f,7f,.32f,.08f,2.4f,.065f,237f,.55f,225f,.24f,.18f,.30f,.17f,0f};
    public static final float[] MIN = {0f,1.0f,0f,0f,0f,0f,0f,0f,0f,0f,0f,0f,0f,0f,0f,0f};
    public static final float[] MAX = {64f,3.0f,90f,25f,1f,1f,24f,1f,360f,1f,360f,1f,1f,1f,1f,48f};
    public static final String[] UNIT = {" dp",""," dp","","",""," dp","","°","","°","","","",""," dp"};
    // Keep Lab2's optical defaults, but start Lab3 with a distinctly thinner highlight.
    private static final String PREFS = "fmv_native_liquid_glass_v1";
    public static float option(Context c, int i) {
        float v=c.getSharedPreferences(PREFS,Context.MODE_PRIVATE).getFloat(KEYS[i],DEFAULT[i]);
        return Float.isFinite(v) ? Math.max(MIN[i],Math.min(MAX[i],v)) : DEFAULT[i];
    }
    public static void setOption(Context c,int i,float v) {
        c.getSharedPreferences(PREFS,Context.MODE_PRIVATE).edit()
            .putFloat(KEYS[i],Float.isFinite(v) ? Math.max(MIN[i],Math.min(MAX[i],v)) : DEFAULT[i]).apply();
    }
    public static void reset(Context c) { c.getSharedPreferences(PREFS,Context.MODE_PRIVATE).edit().clear().apply(); }

    public static final String[] PRESET_NAMES={"清透液态","经典厚边","轻雾玻璃","磨砂晶体","雾面亚克力","烟晶玻璃","冰蓝晶体"};
    public static final String[] PRESET_NOTES={"现有清透折射，薄高光","Lab 2 风格，较宽光边","轻微柔化背景文字","中度雾化，保留光学边缘","强雾化与更高染色","深色染色，低反光","冷蓝色调与晶体光边"};
    // These are parameter presets of the same renderer, not independent material engines.
    public static void applyPreset(Context c,int preset) {
        float[] v=presetValues(preset);
        android.content.SharedPreferences.Editor e=c.getSharedPreferences(PREFS,Context.MODE_PRIVATE).edit();
        for(int i=0;i<KEYS.length;i++)e.putFloat(KEYS[i],v[i]);
        e.apply();
    }

    public static float[] presetValues(int preset) {
        if (preset<0 || preset>=PRESET_NAMES.length) throw new IllegalArgumentException("preset");
        float[] v=DEFAULT.clone();
        switch(preset) {
            case 1:v[4]=.52f;v[6]=12f;v[7]=.14f;v[14]=.24f;break;
            case 2:v[15]=5f;v[5]=.12f;break;
            case 3:v[15]=12f;v[5]=.19f;v[3]=3f;v[4]=.28f;break;
            case 4:v[15]=22f;v[5]=.48f;v[3]=1.5f;v[4]=.16f;v[6]=1.8f;v[7]=.035f;break;
            case 5:v[15]=4f;v[5]=.37f;v[11]=.08f;v[4]=.20f;v[7]=.04f;break;
            case 6:v[15]=3f;v[10]=202f;v[11]=.68f;v[5]=.24f;v[4]=.42f;v[6]=3.2f;break;
        }
        return v;
    }

    // Pixel coordinates in a padded local render node. The straight sides have nonzero
    // normals too, unlike the unmodified PC shader; stars refract along the entire rim.
    private static final String AGSL = """
        uniform shader backdrop;
        uniform float2 size;
        uniform float padding;
        uniform float radius;
        uniform float thickness;
        uniform float ior;
        uniform float travel;
        uniform float dispersion;
        uniform float highlight;
        uniform float tint;
        uniform float density;
        uniform float lightMode;
        uniform float rimWidth;
        uniform float fresnelPower;
        uniform float angle;
        uniform float opposite;
        uniform float3 dyeColor;
        uniform float softness;
        uniform float darkEdge;
        uniform float glintPower;

        float sdf(float2 p) {
            float2 q=abs(p)-(size*.5-radius);
            return length(max(q,float2(0.0)))+min(max(q.x,q.y),0.0)-radius;
        }
        float2 normalAt(float2 p) {
            float2 q=abs(p)-(size*.5-radius);
            float2 outer=max(q,float2(0.0));
            float len=length(outer);
            if(len>0.001) return sign(p)*outer/len;
            if(q.x>q.y) return float2(p.x>=0.0?1.0:-1.0,0.0);
            return float2(0.0,p.y>=0.0?1.0:-1.0);
        }
        half4 main(float2 xy) {
            float2 local=xy-float2(padding);
            float2 p=local-size*.5;
            float dist=sdf(p);
            float mask=1.0-smoothstep(-.7,.7,dist);
            if(mask<=0.0) return half4(0.0);
            float inside=max(-dist,0.0);
            float2 n=normalAt(p);
            float t=thickness<=0.0?0.0:clamp(1.0-inside/max(thickness,1.0),0.0,1.0);
            // Lume's curved-edge incidence and refraction law; clamp near grazing angle.
            float ti=asin(min(.985,t*t));
            float tt=asin(clamp(sin(ti)/max(ior,1.0),0.0,.985));
            float edge=min(1.8,max(0.0,tan(ti-tt)));
            float2 bend=-n*edge*travel;
            float fringe=.02*dispersion;
            float2 l=xy+bend;
            float3 scene=float3(backdrop.eval(l).rgb);
            scene.r=float(backdrop.eval(xy+bend*(1.0+fringe)).r);
            scene.b=float(backdrop.eval(xy+bend*(1.0-fringe)).b);
            // Small optical softening only, preserving clear stars in the center.
            float3 soft=float3(backdrop.eval(l+float2(.65*density,0.0)).rgb
                +backdrop.eval(l-float2(.65*density,0.0)).rgb)*.5;
            scene=mix(scene,soft,softness);
            scene=mix(scene,dyeColor,tint);
            // Optics thickness controls refraction only. White rim width is independent.
            float rim=rimWidth<=0.0?0.0:1.0-smoothstep(0.0,max(.5,rimWidth),inside);
            float directional=dot(n,float2(cos(angle),sin(angle)));
            float glare=pow(max(0.0,directional),1.7)+opposite*pow(max(0.0,-directional),3.0);
            float fresnel=pow(rim,3.5)*fresnelPower;
            float broad=pow(rim,1.6)*highlight*glare;
            float glint=rimWidth<=0.0?0.0:(1.0-smoothstep(.15*density,.65*density,inside))*glintPower*glare;
            float shade=(1.0-smoothstep(.4*density,2.5*density,inside))*darkEdge*max(0.0,-directional);
            scene*=1.0-shade;
            float3 reflected=mix(float3(.94,.97,1.0),float3(.72,.77,.86),lightMode*.5);
            scene=mix(scene,reflected,clamp(broad+fresnel+glint,0.0,.87));
            return half4(half3(clamp(scene,0.0,1.0)*mask),half(mask));
        }
        """;

    private final View owner;
    /** Called in window-pixel coordinates, excluding the lens and its foreground children. */
    public interface Backdrop { void draw(Canvas canvas); }
    public interface Host {
        int backgroundColor();
        boolean lightAppearance();
        boolean reduceTransparency();
        boolean reduceMotion();
    }
    private final Backdrop backdrop;
    private final Host host;
    private final float radiusDp;
    private final int[] ownerXY=new int[2];
    private final float[] current=new float[KEYS.length],last=new float[KEYS.length];
    private RenderNode lens;
    private RuntimeShader shader;
    private int lastW=-1,lastH=-1,lastPad=-1;
    private boolean lastLight,failed;
    private int alpha=255;

    public NativeLiquidGlassDrawable(View owner,float radiusDp,Backdrop backdrop,Host host) {
        if(owner==null||backdrop==null||host==null)throw new IllegalArgumentException("owner, backdrop and host required");
        this.owner=owner;this.radiusDp=radiusDp;this.backdrop=backdrop;this.host=host;
    }
    /** Effective range may be limited by physical lens dimensions and GPU allocation budget. */
    public float getEffectiveOption(int index) { return lastW<0?option(owner.getContext(),index):last[index]; }

    // Bound expanded settings to a 4 megapixel, 4096px-per-axis crop.
    // Reduce travel and blur proportionally rather than sampling outside the recorded backdrop.
    static int paddedBudget(float[] v,int w,int h,float d) {
        if(w<=0||h<=0||w>4096||h>4096||(long)w*h>4_000_000L||!(d>0))return -1;
        double p=(-((double)w+h)+Math.sqrt((double)(w-h)*(w-h)+16_000_000.0))/4.0;
        int maxPad=(int)Math.floor(Math.min(p,Math.min((4096-w)/2.0,(4096-h)/2.0)));
        float margin=3f*d;
        if(maxPad<margin)return -1;
        double requested=(v[2]*1.8*(1+.02*v[3])+v[15]*2.5)*d;
        if(requested>maxPad-margin && requested>0){
            float scale=(float)((maxPad-margin)/requested);
            v[2]*=scale;v[15]*=scale;
        }
        v[0]=Math.min(v[0],h*.48f/d);
        v[6]=Math.min(v[6],h*.48f/d);
        return Math.min(maxPad,(int)Math.ceil((v[2]*1.8*(1+.02*v[3])+3+v[15]*2.5)*d));
    }
    @Override public void draw(Canvas canvas) {
        Rect b=getBounds();
        if (Build.VERSION.SDK_INT<33 || !canvas.isHardwareAccelerated() || failed
                || host.reduceTransparency() || b.width()<=0 || b.height()<=0) {
            fallback(canvas,b); return;
        }
        try {
            if (lens==null) { lens=new RenderNode("Lab optical crop"); shader=new RuntimeShader(AGSL); }
            float d=owner.getResources().getDisplayMetrics().density;
            for(int i=0;i<KEYS.length;i++) current[i]=option(owner.getContext(),i);
            // Pad for all refracted samples, including those just outside the physical shape.
            int w=b.width(),h=b.height();
            int pad=paddedBudget(current,w,h,d);
            if(pad<0){fallback(canvas,b);return;}
            int rw=w+2*pad,rh=h+2*pad;
            lens.setPosition(0,0,rw,rh);
            owner.getLocationInWindow(ownerXY);
            Canvas rec=lens.beginRecording(rw,rh);
            try {
                rec.drawColor(host.backgroundColor());
                rec.translate(pad-ownerXY[0]-b.left,pad-ownerXY[1]-b.top);
                backdrop.draw(rec);
            } finally { lens.endRecording(); }

            boolean light=host.lightAppearance();
            if(lastW!=w||lastH!=h||lastPad!=pad||lastLight!=light||!java.util.Arrays.equals(current,last)) {
                shader.setFloatUniform("size",(float)w,(float)h);
                shader.setFloatUniform("padding",(float)pad);
                shader.setFloatUniform("radius",Math.min(radiusDp*d,Math.min(w,h)*.5f));
                shader.setFloatUniform("thickness",Math.min(current[0]*d,h*.48f));
                shader.setFloatUniform("ior",current[1]);
                shader.setFloatUniform("travel",current[2]*d);
                shader.setFloatUniform("dispersion",current[3]);
                shader.setFloatUniform("highlight",current[4]);
                shader.setFloatUniform("tint",current[5]);
                shader.setFloatUniform("density",d);
                shader.setFloatUniform("lightMode",light?1f:0f);
                shader.setFloatUniform("rimWidth",current[6]*d);
                shader.setFloatUniform("fresnelPower",current[7]);
                shader.setFloatUniform("angle",(float)Math.toRadians(current[8]));
                shader.setFloatUniform("opposite",current[9]);
                int dye=android.graphics.Color.HSVToColor(new float[]{current[10],current[11],light?.94f:.16f});
                shader.setFloatUniform("dyeColor",android.graphics.Color.red(dye)/255f,android.graphics.Color.green(dye)/255f,android.graphics.Color.blue(dye)/255f);
                shader.setFloatUniform("softness",current[12]);
                shader.setFloatUniform("darkEdge",current[13]);
                shader.setFloatUniform("glintPower",current[14]);
                RenderEffect optical=RenderEffect.createRuntimeShaderEffect(shader,"backdrop");
                // Blur only the captured scene BEFORE applying lens geometry, chromatic
                // dispersion and specular rim. Native foreground children stay sharp.
                float fog=current[15]*d;
                if(fog>.05f) {
                    RenderEffect frost=RenderEffect.createBlurEffect(fog,fog,android.graphics.Shader.TileMode.CLAMP);
                    lens.setRenderEffect(RenderEffect.createChainEffect(optical,frost));
                } else lens.setRenderEffect(optical);
                System.arraycopy(current,0,last,0,KEYS.length);
                lastW=w;lastH=h;lastPad=pad;lastLight=light;
            }
            int save=canvas.save();
            canvas.clipRect(b);
            canvas.translate(b.left-pad,b.top-pad);
            canvas.drawRenderNode(lens);
            canvas.restoreToCount(save);
            // Refresh only visible surfaces; no background service, no screen capture.
            if(owner.isShown() && owner.getWindowVisibility()==View.VISIBLE && owner.hasWindowFocus())
                owner.postInvalidateDelayed(host.reduceMotion()?66L:32L);
        } catch(RuntimeException | LinkageError ex) {
            failed=true;
            Log.w("LabLiquidGlass","Native lens unavailable; using accessible fallback",ex);
            fallback(canvas,b);
        }
    }
    private void fallback(Canvas c,Rect b) {
        android.graphics.drawable.GradientDrawable x=new android.graphics.drawable.GradientDrawable();
        x.setColor(host.backgroundColor());
        x.setCornerRadius(radiusDp*owner.getResources().getDisplayMetrics().density);
        x.setBounds(b);x.setAlpha(alpha);x.draw(c);
    }
    @Override public void setAlpha(int alpha) { this.alpha=alpha;invalidateSelf(); }
    @Override public void setColorFilter(ColorFilter colorFilter) { }
    @Override public int getOpacity() { return PixelFormat.TRANSLUCENT; }
    @Override public void getOutline(android.graphics.Outline outline) {
        Rect b=getBounds();
        if(!b.isEmpty()) outline.setRoundRect(b,Math.min(radiusDp*owner.getResources().getDisplayMetrics().density,Math.min(b.width(),b.height())*.5f));
    }
}
