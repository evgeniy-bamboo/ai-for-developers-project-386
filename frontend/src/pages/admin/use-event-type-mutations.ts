import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  eventTypesDeleteMutation,
  eventTypesListQueryKey,
} from "@/generated/@tanstack/react-query.gen.ts";
import { eventTypesCreate, eventTypesUpdate } from "@/generated/sdk.gen.ts";
import type { EventTypeInput } from "@/generated/types.gen.ts";

/**
 * Refetches the list once a mutation settles, whatever the outcome. The mutation stays
 * pending until the list is back, so the old card never flashes in.
 */
function useInvalidateEventTypes() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: eventTypesListQueryKey() });
}

/** Creates without an `id`, else replaces that Event type. Pessimistic: no cache writes. */
export function useSaveEventType() {
  const invalidate = useInvalidateEventTypes();
  return useMutation({
    mutationFn: async ({ id, input }: { id?: string; input: EventTypeInput }) =>
      id === undefined
        ? (await eventTypesCreate({ body: input, throwOnError: true })).data
        : (await eventTypesUpdate({ path: { id }, body: input, throwOnError: true })).data,
    onSettled: invalidate,
  });
}

export function useDeleteEventType() {
  const invalidate = useInvalidateEventTypes();
  return useMutation({ ...eventTypesDeleteMutation(), onSettled: invalidate });
}
