import { createServerFn } from '@tanstack/react-start';
import { sessionInput } from '../plans/preparation';
import { createTaskInput, editTaskInput, completeTaskInput, removeTaskInput } from './tasks';
import { listTasks, createTask, editTask, completeTask, removeTask } from './tasks.server';

export const getTasks = createServerFn({ method: 'GET' })
  .validator(sessionInput)
  .handler(({ data }) => listTasks(data.initiatingSessionId));
export const addTask = createServerFn({ method: 'POST' })
  .validator(createTaskInput)
  .handler(({ data }) => createTask(data.initiatingSessionId, data.taskId, data.fields));
export const saveTask = createServerFn({ method: 'POST' })
  .validator(editTaskInput)
  .handler(({ data }) =>
    editTask(data.initiatingSessionId, data.taskId, data.fields, data.version),
  );
export const setTaskCompleted = createServerFn({ method: 'POST' })
  .validator(completeTaskInput)
  .handler(({ data }) => completeTask(data.initiatingSessionId, data.taskId, data.completed));
export const deleteTask = createServerFn({ method: 'POST' })
  .validator(removeTaskInput)
  .handler(({ data }) => removeTask(data.initiatingSessionId, data.taskId, data.version));
