import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { useStore } from '../store';
import { syncWidgets } from '../widgets/sync';
import { canRead } from './native';
import { useSms } from './store';
import { syncMessages } from './sync';

const TASK = 'check-messages';

// Android can start this with no screen open, so index.ts loads this file first.
TaskManager.defineTask(TASK, async () => {
  try {
    useStore.getState().runDue();
    await syncMessages();
    syncWidgets();
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch {
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

/** Daily and weekly checks also run while the app is closed. Android picks the exact moment. */
export const scheduleChecks = async () => {
  if (!canRead) return;
  const { on, when, senders } = useSms.getState();
  const want = on && when !== 'open' && senders.length > 0;
  const has = await TaskManager.isTaskRegisteredAsync(TASK);
  if (want && !has) await BackgroundTask.registerTaskAsync(TASK, { minimumInterval: 6 * 60 });
  else if (!want && has) await BackgroundTask.unregisterTaskAsync(TASK);
};
