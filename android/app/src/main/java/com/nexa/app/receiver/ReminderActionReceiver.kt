package com.nexa.app.receiver

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import com.nexa.app.manager.FloatWindowManager
import com.nexa.app.reminder.ReminderNotifier
import com.nexa.app.reminder.ReminderScheduler
import com.nexa.app.reminder.ReminderStore
import com.nexa.app.service.FloatWindowService

/** Notification actions are handled by a BroadcastReceiver, not a foreground service. */
class ReminderActionReceiver : BroadcastReceiver() {
    companion object {
        const val ACTION_CYCLE_STATUS = "com.nexa.app.action.REMINDER_CYCLE_STATUS"
        const val ACTION_DISMISS = "com.nexa.app.action.REMINDER_DISMISS"
        const val EXTRA_TODO_ID = "todo_id"
        const val EXTRA_REMINDER_AT = "reminder_at"
    }

    override fun onReceive(context: Context, intent: Intent) {
        val id = intent.getLongExtra(EXTRA_TODO_ID, -1L)
        val at = intent.getLongExtra(EXTRA_REMINDER_AT, -1L)
        // Extras alone do not make a PendingIntent distinct. Require both
        // pieces of evidence, including when a newer reminder has fired.
        if (id <= 0L || at <= 0L || intent.dataString != "nexa://reminder/action/$id/$at") return
        val record = ReminderStore.get(context, id) ?: return
        if (!record.fired || record.reminderAt != at) return

        when (intent.action) {
            ACTION_CYCLE_STATUS -> {
                val next = when (record.status) {
                    "todo" -> "in-progress"
                    "in-progress" -> "completed"
                    else -> "todo"
                }
                ReminderStore.updateStatus(context, id, next)
                FloatWindowManager.updateTodoStatus(id, next)
                ReminderNotifier.postTodo(context, id, record.text, next, record.reminderAt, alert = false)
                broadcastMutation(context, id, "status", next)
                FloatWindowService.refreshKeeper(context)
            }

            ACTION_DISMISS -> {
                FloatWindowManager.dismissTodoReminder(id, silent = true)
                ReminderStore.dismiss(context, id)
                ReminderScheduler.cancelTodo(context, id)
                ReminderNotifier.cancelTodo(context, id)
                broadcastMutation(context, id, "clearReminder", null)
                FloatWindowService.refreshKeeper(context)
            }
        }
    }

    private fun broadcastMutation(context: Context, id: Long, type: String, status: String?) {
        context.sendBroadcast(Intent(FloatWindowService.ACTION_NATIVE_TODO_MUTATED).apply {
            setPackage(context.packageName)
            putExtra(FloatWindowService.EXTRA_TODO_ID, id)
            putExtra("mutation_type", type)
            if (status != null) putExtra(FloatWindowService.EXTRA_TODO_STATUS, status)
        })
    }
}
