package com.nexa.app;
import android.animation.ValueAnimator;
import android.app.Activity;
import android.graphics.*;
import android.os.*;
import android.view.*;
import android.webkit.WebView;
import android.widget.FrameLayout;
import androidx.core.graphics.PathParser;
import dev.personalapp.forge.glass.NativeLiquidGlassDrawable;
import org.json.*;

/** Native optical presentation only. Original transparent DOM nav handles input.
 * Coalesced viewport strip captures exclude this sibling lens; no external screen capture.
 * WebView software draw is a compatibility adapter, not GPU-native WebView texture access. */
final class NexaNativeNavGlass extends View {
    final Activity a; final WebView web; final FrameLayout root;
    final Paint paint=new Paint(Paint.ANTI_ALIAS_FLAG|Paint.FILTER_BITMAP_FLAG);
    final int bg=0xfff7f2e8; Bitmap snapshot; Rect captureRect;
    final String[] labels={"首页","Todo","Note","Timeline","Space"};
    final int[] colors={0xffa88152,0xff548d79,0xff638ea3,0xff8e7ea1,0xff8e7ea1};
    final int[] fills={0xfff1e7d8,0xffe9f0e8,0xffeaf0f1,0xfff0e8f3,0xffeeebf2};
    final String[] paths={"M3 10 L12 3 L21 10 L21 21 L14 21 L14 14 L10 14 L10 21 L3 21 Z","M21 12 A9 9 0 1 1 3 12 A9 9 0 0 1 21 12 M8 12 L11 15 L16 9","M6 3 H14 L18 7 V21 H6 Z M14 3 V8 H18 M9 12 H15 M9 16 H14","M7 4 V20 M7 6 H11 M7 12 H14 M7 18 H12 M5 6 H9 M5 12 H9 M5 18 H9","M4 4 H10 V10 H4 Z M14 4 H20 V10 H14 Z M4 14 H10 V20 H4 Z M14 14 H20 V20 H14 Z"};
    final Path[] icons=new Path[5]; final RectF[] buttons=new RectF[5];
    int active=0,lastActive=-1,generation=0;boolean priming=false,ready=false,disabled=false;
    float capsuleLeft,capsuleWidth,capsuleTop,capsuleHeight,capsuleScale=1;
    ValueAnimator anim;long lastCapture;
    NexaNativeNavGlass(Activity a,WebView w,FrameLayout root){super(a);this.a=a;web=w;this.root=root;setClickable(false);setFocusable(false);setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
        for(int i=0;i<5;i++){icons[i]=PathParser.createPathFromPathData(paths[i]);buttons[i]=new RectF();}
        NativeLiquidGlassDrawable.Host host=new NativeLiquidGlassDrawable.Host(){public int backgroundColor(){return bg;} public boolean lightAppearance(){return true;}public boolean reduceTransparency(){return false;}public boolean reduceMotion(){return !ValueAnimator.areAnimatorsEnabled();}};
        setBackground(new NativeLiquidGlassDrawable(this,22,c->{if(snapshot!=null&&captureRect!=null)c.drawBitmap(snapshot,null,captureRect,paint);},host));
    }
    void signal(boolean ok){web.evaluateJavascript("window.__fmvNativeNavReady && window.__fmvNativeNavReady("+ok+");",null);}
    void hide(){++generation;priming=false;if(anim!=null)anim.cancel();lastActive=-1;boolean was=ready||getVisibility()==VISIBLE;ready=false;setVisibility(GONE);snapshot=null;captureRect=null;if(was)signal(false);}
    void update(String json){
        if(disabled)return;
        try{
            JSONObject d=new JSONObject(json);if(!d.optBoolean("visible")||!web.isShown()||web.getWidth()<=0||root.getHeight()<=0){hide();return;}
            double vw=d.getDouble("viewport");if(vw<100||vw>2000)return;float scale=(float)(web.getWidth()/vw);
            int l=Math.round((float)d.getDouble("left")*scale),t=Math.round((float)d.getDouble("top")*scale),w=Math.round((float)d.getDouble("width")*scale),h=Math.round((float)d.getDouble("height")*scale);
            if(w<=0||h<=0||w>web.getWidth()+2||h>web.getHeight()/2||l< -2||t<0||t+h>root.getHeight()+4){hide();return;}
            JSONArray bs=d.getJSONArray("buttons");if(bs.length()!=5)return;
            for(int i=0;i<5;i++){JSONObject b=bs.getJSONObject(i);float x=(float)b.getDouble("left")*scale,y=(float)b.getDouble("top")*scale,bw=(float)b.getDouble("width")*scale,bh=(float)b.getDouble("height")*scale;buttons[i].set(x,y,x+bw,y+bh);}
            int selected=Math.max(0,Math.min(4,d.optInt("active",0)));
            FrameLayout.LayoutParams lp=(FrameLayout.LayoutParams)getLayoutParams();if(lp.width!=w||lp.height!=h||lp.leftMargin!=l||lp.topMargin!=t){lp=new FrameLayout.LayoutParams(w,h,Gravity.TOP|Gravity.LEFT);lp.leftMargin=l;lp.topMargin=t;setLayoutParams(lp);}
            if(!ready){if(priming)return;priming=true;final int ticket=++generation;signal(true);web.postVisualStateCallback(ticket,new WebView.VisualStateCallback(){public void onComplete(long requestId){if(ticket!=generation||!priming)return;priming=false;if(capture(l,t,w,h)){ready=true;setVisibility(VISIBLE);lastActive=-1;select(selected);}else{disabled=true;hide();signal(false);}}});postDelayed(()->{if(ticket==generation&&priming){disabled=true;hide();signal(false);}},1200);}
            else {select(selected);if(SystemClock.uptimeMillis()-lastCapture>=145&&!capture(l,t,w,h)){disabled=true;hide();signal(false);}invalidate();}
        }catch(Exception e){hide();signal(false);}
    }
    boolean capture(int l,int t,int w,int h){
        lastCapture=SystemClock.uptimeMillis();Bitmap b=null;
        try{
            int pad=Math.round(205*getResources().getDisplayMetrics().density),x=Math.max(0,l-pad),y=Math.max(0,t-pad),right=Math.min(web.getWidth(),l+w+pad),bottom=Math.min(web.getHeight(),t+h+pad);
            int cw=right-x,ch=bottom-y;if(cw<1||ch<1)return false;float s=Math.min(1f,(float)Math.sqrt(650000.0/((long)cw*ch)));
            b=Bitmap.createBitmap(Math.max(1,Math.round(cw*s)),Math.max(1,Math.round(ch*s)),Bitmap.Config.ARGB_8888);Canvas c=new Canvas(b);c.scale(s,s);c.translate(-x,-y);web.draw(c);
            if(Color.alpha(b.getPixel(b.getWidth()/2,b.getHeight()/2))==0){b.recycle();return false;}
            int[] xy=new int[2];web.getLocationInWindow(xy);snapshot=b;captureRect=new Rect(x+xy[0],y+xy[1],right+xy[0],bottom+xy[1]);return true;
        }catch(RuntimeException|OutOfMemoryError e){if(b!=null)b.recycle();return false;}
    }
    void select(int index){
        RectF end=buttons[index];if(index==lastActive&&Math.abs(capsuleLeft-end.left)<.2&&Math.abs(capsuleWidth-end.width())<.2)return;
        active=index;if(index==lastActive&&anim!=null&&anim.isRunning())return;
        if(anim!=null)anim.cancel();float left=capsuleLeft,width=capsuleWidth,top=capsuleTop,height=capsuleHeight;
        if(lastActive<0||!ValueAnimator.areAnimatorsEnabled()){capsuleLeft=end.left;capsuleWidth=end.width();capsuleTop=end.top;capsuleHeight=end.height();capsuleScale=1;lastActive=index;invalidate();return;}
        final RectF target=new RectF(end);final float travel=target.centerX()-(left+width/2);lastActive=index;
        anim=ValueAnimator.ofFloat(0,1);anim.setDuration(420);anim.setInterpolator(new android.view.animation.LinearInterpolator());
        anim.addUpdateListener(v->{float p=(float)v.getAnimatedValue(),e=1-(float)Math.pow(1-p,3);float center=left+width/2+travel*e+(float)Math.sin(2*Math.PI*p)*(1-p)*travel*.045f;
            capsuleWidth=width+(target.width()-width)*e+(float)Math.sin(Math.PI*p)*Math.min(28*getResources().getDisplayMetrics().density,Math.abs(travel)*.24f);capsuleLeft=center-capsuleWidth/2;capsuleTop=top+(target.top-top)*e;capsuleHeight=height+(target.height()-height)*e;capsuleScale=1-.045f*(float)Math.sin(Math.PI*p);invalidate();});anim.start();
    }
    @Override protected void onDraw(Canvas c){
        super.onDraw(c);float dp=getResources().getDisplayMetrics().density;
        paint.setStyle(Paint.Style.FILL);paint.setColor(fills[active]);paint.setAlpha(215);
        float cy=capsuleTop+capsuleHeight/2,hh=capsuleHeight*capsuleScale/2;
        c.drawRoundRect(capsuleLeft+2*dp,cy-hh,capsuleLeft+capsuleWidth-2*dp,cy+hh,14*dp,14*dp,paint);
        paint.setAlpha(255);for(int i=0;i<5;i++){RectF b=buttons[i];float size=23*dp,ix=b.centerX()-size/2,iy=b.top+6*dp-(i==active?1*dp:0);
            int save=c.save();c.translate(ix,iy);c.scale(size/24,size/24);paint.setStyle(Paint.Style.STROKE);paint.setStrokeWidth(1.5f);paint.setStrokeCap(Paint.Cap.ROUND);paint.setStrokeJoin(Paint.Join.ROUND);paint.setColor(colors[i]);if(icons[i]!=null)c.drawPath(icons[i],paint);c.restoreToCount(save);
            paint.setStyle(Paint.Style.FILL);paint.setColor(i==active?0xff514332:0xff796e60);paint.setTextSize(11*dp);paint.setTextAlign(Paint.Align.CENTER);c.drawText(labels[i],b.centerX(),iy+size+15*dp,paint);}
    }
}
