import { getBettingBundle, requestedTourId, withLiveData } from './_publicData';
import type { PublicAccessEvent } from './_publicAccess';

type Event = PublicAccessEvent & { queryStringParameters?: Record<string, string | undefined> | null };

export const handler = async (event: Event) => withLiveData(event, (supabase) => getBettingBundle(supabase, requestedTourId(event)));
