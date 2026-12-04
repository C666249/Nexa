package com.nexa.app;

import android.app.Activity;
import android.content.Context;
import android.graphics.*;
import android.graphics.drawable.GradientDrawable;
import android.os.*;
import android.view.*;
import android.webkit.WebView;
import android.widget.*;
import dev.personalapp.forge.glass.NativeLiquidGlassDrawable;
import dev.personalapp.forge.glass.NativeGlassStudio;

/** FMV native material in the same Activity window. One PixelCopy of this app only,
 * before the overlay is attached; frozen during parameter editing, never persisted.
 * Existing WebView data, routes, keyboard and controls remain their own owners. */
public final class NexaGlassOverlay {
    public final FrameLayout root;
    private final Activity activity;
    private final WebView web;
    private FrameLayout overlay;
    private NexaNativeNavGlass nativeNav;
    private Bitmap snapshot;
    private Rect captureRect;
    private int generation;
    private boolean pending;
    private final int bg=Color.rgb(255,253,248), ink=Color.rgb(68,56,43), muted=Color.rgb(120,105,88), accent=Color.rgb(124,101,145), surface=Color.rgb(241,233,225);
    public NexaGlassOverlay(Activity activity,WebView web){
        this.activity=activity;this.web=web;
        root=new FrameLayout(activity);root.setBackgroundColor(bg);
        root.addView(web,new FrameLayout.LayoutParams(-1,-1));
        if(Build.VERSION.SDK_INT>=33){nativeNav=new NexaNativeNavGlass(activity,web,root);root.addView(nativeNav,new FrameLayout.LayoutParams(1,1));nativeNav.setVisibility(View.GONE);}
    }
    private int dp(float x){return Math.round(x*activity.getResources().getDisplayMetrics().density);}
    public void updateNav(String json){if(nativeNav!=null){if(overlay!=null||pending)nativeNav.hide();else nativeNav.update(json);}}
    public void hideNav(){if(nativeNav!=null)nativeNav.hide();}
    public void open(){
        if(overlay!=null||pending)return;
        hideNav();
        if(Build.VERSION.SDK_INT<33){Toast.makeText(activity,"Android 13+ 才支持原生光学折射",Toast.LENGTH_SHORT).show();return;}
        if(root.getWidth()<=0||root.getHeight()<=0)return;
        final int ticket=++generation;
        final int[] xy=new int[2];web.getLocationInWindow(xy);
        final Rect rect=new Rect(xy[0],xy[1],xy[0]+web.getWidth(),xy[1]+web.getHeight());
        if(rect.width()<=0||rect.height()<=0)return;
        float scale=Math.min(1f,(float)Math.sqrt(1600000.0/((long)rect.width()*rect.height())));
        final Bitmap capture=Bitmap.createBitmap(Math.max(1,Math.round(rect.width()*scale)),Math.max(1,Math.round(rect.height()*scale)),Bitmap.Config.ARGB_8888);
        pending=true;
        try{
            PixelCopy.request(activity.getWindow(),rect,capture,result->{
                if(ticket!=generation||activity.isFinishing()||activity.isDestroyed()){capture.recycle();return;}
                pending=false;
                if(result!=PixelCopy.SUCCESS){capture.recycle();Toast.makeText(activity,"背景采样失败，请重新打开调控室",Toast.LENGTH_SHORT).show();return;}
                snapshot=capture;captureRect=rect;show();
            },new Handler(Looper.getMainLooper()));
        }catch(RuntimeException e){pending=false;capture.recycle();Toast.makeText(activity,"无法采样当前页面",Toast.LENGTH_SHORT).show();}
    }
    private GradientDrawable fill(int color,float radius){GradientDrawable d=new GradientDrawable();d.setColor(color);d.setCornerRadius(dp(radius));return d;}
    private void show(){
        if(!activity.getSharedPreferences("nexa_fmv_glass",Context.MODE_PRIVATE).getBoolean("initialized",false)){
            NativeLiquidGlassDrawable.applyPreset(activity,2);
            activity.getSharedPreferences("nexa_fmv_glass",Context.MODE_PRIVATE).edit().putBoolean("initialized",true).apply();
        }
        overlay=new FrameLayout(activity);overlay.setBackgroundColor(0x38000000);overlay.setClickable(true);
        overlay.setOnClickListener(v->close());root.addView(overlay,new FrameLayout.LayoutParams(-1,-1));
        final NativeLiquidGlassDrawable.Host host=new NativeLiquidGlassDrawable.Host(){
            public int backgroundColor(){return bg;}
            public boolean lightAppearance(){return true;}
            public boolean reduceTransparency(){return false;}
            public boolean reduceMotion(){return !android.animation.ValueAnimator.areAnimatorsEnabled();}
        };
        NativeLiquidGlassDrawable.Backdrop backdrop=c->{
            if(snapshot!=null&&!snapshot.isRecycled()&&captureRect!=null)c.drawBitmap(snapshot,null,captureRect,new Paint(Paint.FILTER_BITMAP_FLAG));
            c.drawColor(0x16000000);
        };
        LinearLayout sheet=new LinearLayout(activity);sheet.setOrientation(LinearLayout.VERTICAL);sheet.setPadding(dp(8),dp(10),dp(8),dp(12));sheet.setClickable(true);
        sheet.setBackground(new NativeLiquidGlassDrawable(sheet,28,backdrop,host));
        FrameLayout.LayoutParams sp=new FrameLayout.LayoutParams(-1,Math.round(root.getHeight()*.86f),Gravity.BOTTOM);sp.setMargins(dp(10),0,dp(10),dp(8));overlay.addView(sheet,sp);
        LinearLayout top=new LinearLayout(activity);top.setGravity(Gravity.CENTER_VERTICAL);top.setPadding(dp(16),0,dp(12),0);
        TextView label=new TextView(activity);label.setText("FMV · 原生材质实验室");label.setTextSize(14);label.setTextColor(ink);top.addView(label,new LinearLayout.LayoutParams(0,dp(42),1));
        Button done=new Button(activity);done.setText("完成");done.setAllCaps(false);done.setTextColor(ink);done.setBackground(fill(0xfff4eee7,18));done.setOnClickListener(v->close());top.addView(done,new LinearLayout.LayoutParams(dp(74),dp(44)));sheet.addView(top);
        FrameLayout preview=new FrameLayout(activity);
        FrameLayout lens=new FrameLayout(activity);FrameLayout.LayoutParams lp=new FrameLayout.LayoutParams(-1,dp(66),Gravity.CENTER);lp.setMargins(dp(9),0,dp(9),0);
        preview.addView(lens,lp);lens.setBackground(new NativeLiquidGlassDrawable(lens,30,backdrop,host));
        TextView text=new TextView(activity);text.setText("Liquid Glass");text.setTextSize(18);text.setTextColor(ink);text.setGravity(Gravity.CENTER);lens.addView(text,new FrameLayout.LayoutParams(-1,-1));
        NativeGlassStudio studio=new NativeGlassStudio(activity,preview,()->{lens.invalidate();sheet.invalidate();},ink,muted,accent,surface);
        studio.setBackground(fill(0xeafffdf8,22));
        sheet.addView(studio,new LinearLayout.LayoutParams(-1,0,1));
        if(android.animation.ValueAnimator.areAnimatorsEnabled()){
            sheet.setTranslationY(dp(44));sheet.setAlpha(.55f);
            sheet.animate().translationY(0).alpha(1).setDuration(310).setInterpolator(new android.view.animation.DecelerateInterpolator(1.5f)).start();
        }
    }
    public boolean close(){
        boolean was=overlay!=null||pending;generation++;pending=false;
        if(overlay!=null){overlay.animate().cancel();root.removeView(overlay);overlay=null;}
        // The previous render display list may still reference the bitmap. Drop our
        // strong reference and let Android recycle it only after rendering releases it.
        snapshot=null;captureRect=null;return was;
    }
}
