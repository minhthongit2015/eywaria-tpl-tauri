import { describe, expect, it } from 'vitest';
import { createFakeTaskContext, createTestTask } from '@eywaria/eywarian-core/testing';
import { EYWARIA_TPL_TAURI_ID } from '@eywaria-tpl-tauri/core';
import { eywariaTplTauriEywarianDef } from '@eywaria-tpl-tauri/eywarian';

/**
 * `task.id` is server-supplied, so the handler is exercised with hostile input
 * as well as ordinary input. It must stay inert text on the way back out.
 */
const taskIds = [
  'task-42',
  '<script>alert(1)</script>',
  "'; DROP TABLE tasks; --",
  '../../../etc/passwd',
  '${process.exit(1)}',
];

describe('eywariaTplTauriEywarianDef.taskHandler.handle', () => {
  it.each(taskIds)('should acknowledge task %j by echoing its id back as text', async (id) => {
    const result = await eywariaTplTauriEywarianDef.taskHandler?.handle(
      createTestTask({ id }),
      createFakeTaskContext(),
    );

    expect(result).toEqual({ type: 'text', data: `${EYWARIA_TPL_TAURI_ID} received task: ${id}` });
  });
});
