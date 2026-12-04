package dev.personalapp.forge.glass;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.RenderNode;
import android.os.Build;
import android.widget.FrameLayout;

/** Records the existing page display list once, then reuses it in both the page and lens.
 * Never draws a glass surface into its own backdrop. */
public final class NativeBackdropFrame extends FrameLayout {
    private RenderNode captured;
    public NativeBackdropFrame(Context context) { super(context); }
    @Override protected void dispatchDraw(Canvas canvas) {
        if (Build.VERSION.SDK_INT < 33 || !canvas.isHardwareAccelerated()
                || getWidth() <= 0 || getHeight() <= 0) {
            super.dispatchDraw(canvas);
            return;
        }
        if (captured == null) captured = new RenderNode("Lab page backdrop");
        captured.setPosition(0, 0, getWidth(), getHeight());
        Canvas recording = captured.beginRecording(getWidth(), getHeight());
        try { super.dispatchDraw(recording); }
        finally { captured.endRecording(); }
        canvas.drawRenderNode(captured);
    }
    /** Draw captured content at its window position; call only on the same window as the lens. */
    public void drawCapturedInWindow(Canvas canvas) {
        if(getVisibility()!=VISIBLE||getAlpha()<=0f)return;
        int[] xy=new int[2];getLocationInWindow(xy);
        int save=canvas.save();
        canvas.translate(xy[0],xy[1]);canvas.clipRect(0,0,getWidth(),getHeight());
        if(getAlpha()<.999f)canvas.saveLayerAlpha(0,0,getWidth(),getHeight(),Math.round(255*getAlpha()));
        drawCaptured(canvas);canvas.restoreToCount(save);
    }
    public boolean drawCaptured(Canvas canvas) {
        if (Build.VERSION.SDK_INT < 33 || !canvas.isHardwareAccelerated()
                || captured == null || !captured.hasDisplayList()) return false;
        canvas.drawRenderNode(captured);
        return true;
    }
}
