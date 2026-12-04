package dev.personalapp.forge.glass;

import android.content.Context;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.content.res.ColorStateList;
import android.view.Gravity;
import android.view.View;
import android.widget.*;
import java.util.Locale;

/** Reusable native control room extracted from the Lab4 interaction.
 * Supply a same-window preview lens using the same backdrop and host as the target surfaces.
 * No dependency on Lunaxy, playback, or FMV Web.
 */
public final class NativeGlassStudio extends LinearLayout {
    private final Context c;
    private final View preview;
    private final Runnable changed;
    private final LinearLayout controls;
    private final TextView note;
    private final int ink,muted,accent,surface;
    public NativeGlassStudio(Context c,View preview,Runnable changed,int ink,int muted,int accent,int surface) {
        super(c);this.c=c;this.preview=preview;this.changed=changed;this.ink=ink;this.muted=muted;this.accent=accent;this.surface=surface;
        setOrientation(VERTICAL);setPadding(dp(14),dp(10),dp(14),dp(10));
        addView(label("液态玻璃调控室",19,ink),new LayoutParams(-1,dp(40)));
        addView(label("折射、白边、背景雾化独立调节",12,muted),new LayoutParams(-1,dp(30)));
        addView(preview,new LayoutParams(-1,dp(88)));
        HorizontalScrollView strip=new HorizontalScrollView(c);strip.setHorizontalScrollBarEnabled(false);
        LinearLayout row=new LinearLayout(c);row.setOrientation(HORIZONTAL);strip.addView(row);addView(strip,new LayoutParams(-1,dp(50)));
        note=label("自由调节或选择材质预设",11,muted);addView(note,new LayoutParams(-1,dp(28)));
        ScrollView scroll=new ScrollView(c);scroll.setVerticalScrollBarEnabled(false);
        controls=new LinearLayout(c);controls.setOrientation(VERTICAL);scroll.addView(controls);
        addView(scroll,new LayoutParams(-1,0,1));
        for(int i=0;i<NativeLiquidGlassDrawable.PRESET_NAMES.length;i++){
            final int preset=i;TextView chip=label(NativeLiquidGlassDrawable.PRESET_NAMES[i],12,ink);
            chip.setPadding(dp(12),0,dp(12),0);chip.setGravity(Gravity.CENTER);
            GradientDrawable bg=new GradientDrawable();bg.setColor(surface);bg.setCornerRadius(dp(16));chip.setBackground(bg);
            LayoutParams p=new LayoutParams(-2,dp(44));p.rightMargin=dp(6);row.addView(chip,p);
            chip.setClickable(true);chip.setFocusable(true);
            chip.setOnClickListener(v->{NativeLiquidGlassDrawable.applyPreset(c,preset);note.setText(NativeLiquidGlassDrawable.PRESET_NOTES[preset]);refresh();renderControls();});
        }
        renderControls();
    }
    private int dp(float v){return Math.round(v*getResources().getDisplayMetrics().density);}
    private TextView label(String s,float sp,int color){TextView t=new TextView(c);t.setText(s);t.setTextSize(sp);t.setTextColor(color);t.setGravity(Gravity.CENTER_VERTICAL);return t;}
    private void refresh(){preview.invalidate();if(changed!=null)changed.run();}
    private void section(String s){controls.addView(label(s,14,ink),new LayoutParams(-1,dp(34)));}
    private void renderControls(){
        controls.removeAllViews();
        if(android.os.Build.VERSION.SDK_INT<33){section("Android 13+ 支持实时折射");return;}
        for(int i=0;i<NativeLiquidGlassDrawable.KEYS.length;i++){
            if(i==0)section("折射");
            if(i==4)section("边缘与光照");
            if(i==9)section("色调与细节");
            if(i==15)section("背景雾化（0 为清透）");
            controls.addView(slider(i),new LayoutParams(-1,-2));
        }
        TextView info=label("扩展范围：极端数值受镜片尺寸、GPU 采样面积限制；前景保持清晰。",11,muted);
        info.setPadding(0,dp(8),0,dp(8));controls.addView(info);
    }
    private View slider(int i){
        LinearLayout box=new LinearLayout(c);box.setOrientation(VERTICAL);
        float min=NativeLiquidGlassDrawable.MIN[i],max=NativeLiquidGlassDrawable.MAX[i],value=NativeLiquidGlassDrawable.option(c,i);
        TextView t=label(valueText(i,value),12,ink);box.addView(t,new LayoutParams(-1,dp(25)));
        SeekBar bar=new SeekBar(c);bar.setMax(1000);bar.setProgress(Math.round(1000*(value-min)/(max-min)));
        bar.setContentDescription(NativeLiquidGlassDrawable.LABELS[i]);bar.setProgressTintList(ColorStateList.valueOf(accent));bar.setThumbTintList(ColorStateList.valueOf(accent));
        bar.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener(){
            public void onProgressChanged(SeekBar seek,int p,boolean user){if(!user)return;float v=min+(max-min)*p/1000f;NativeLiquidGlassDrawable.setOption(c,i,v);t.setText(valueText(i,v));note.setText("自定义材质");refresh();}
            public void onStartTrackingTouch(SeekBar s){}
            public void onStopTrackingTouch(SeekBar s){}
        });
        box.addView(bar,new LayoutParams(-1,dp(48)));return box;
    }
    private static String valueText(int i,float value){
        String unit=NativeLiquidGlassDrawable.UNIT[i];
        String formatted=(i==4||i==5||i==7||i==9||i==11||i==12||i==13||i==14)
            ?String.format(Locale.ROOT,"%.1f%%",value*100)
            :String.format(Locale.ROOT,"%.2f%s",value,unit);
        return NativeLiquidGlassDrawable.LABELS[i]+"   "+formatted;
    }
}
