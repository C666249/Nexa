package com.nexa.app

import android.view.MotionEvent
import kotlin.math.abs
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min

/** Native-only recognizer; thresholds in dp, not physical pixels. */
internal class AgentTwoFingerWake {
    private var firstAt = 0L
    private var firstX = 0f
    private var firstY = 0f
    private var idA = -1
    private var idB = -1
    private var ax = 0f
    private var ay = 0f
    private var bx = 0f
    private var by = 0f
    private var rejected = false
    var canCommit = false
        private set

    fun reset() { firstAt = 0L; idA = -1; idB = -1; rejected = false; canCommit = false }
    fun invalidate() { rejected = true; canCommit = false }

    fun observe(e: MotionEvent, density: Float): Boolean {
        val d = density.coerceAtLeast(0.1f)
        when (e.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                reset(); firstAt = e.eventTime; firstX = e.x; firstY = e.y
            }
            MotionEvent.ACTION_POINTER_DOWN -> {
                if (rejected || e.pointerCount != 2 || e.eventTime - firstAt > 350L ||
                    hypot(e.getX(0) - firstX, e.getY(0) - firstY) > 24f * d) {
                    invalidate(); return false
                }
                idA = e.getPointerId(0); idB = e.getPointerId(1)
                ax = e.getX(0); ay = e.getY(0); bx = e.getX(1); by = e.getY(1)
                if (hypot(ax - bx, ay - by) < 24f * d) invalidate()
            }
            MotionEvent.ACTION_MOVE -> {
                if (rejected) return false
                if (idA < 0 || idB < 0) {
                    if (hypot(e.x - firstX, e.y - firstY) > 24f * d) invalidate()
                    return false
                }
                if (e.pointerCount != 2) { invalidate(); return false }
                val a = e.findPointerIndex(idA); val b = e.findPointerIndex(idB)
                if (a < 0 || b < 0) { invalidate(); return false }
                val dxA = (e.getX(a) - ax) / d; val dyA = (e.getY(a) - ay) / d
                val dxB = (e.getX(b) - bx) / d; val dyB = (e.getY(b) - by) / d
                val drift = max(abs(dxA), abs(dxB))
                if ((drift > 24f && drift > max(dyA,dyB)) ||
                    min(dyA,dyB) < -18f || abs(dxA-dxB)>40f || abs(dyA-dyB)>48f) {
                    invalidate(); return false
                }
                if (matches(dxA,dyA,dxB,dyB)) { canCommit = true; return true }
            }
            MotionEvent.ACTION_POINTER_UP, MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> invalidate()
        }
        return false
    }

    companion object {
        fun matches(dxA:Float,dyA:Float,dxB:Float,dyB:Float):Boolean {
            val dy = min(dyA,dyB)
            val drift = max(abs(dxA),abs(dxB))
            return dy>=52f && dy>drift*1.25f && abs(dyA-dyB)<=44f && abs(dxA-dxB)<=40f
        }
    }
}
