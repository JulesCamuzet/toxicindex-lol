import { createHash } from 'node:crypto';
import { getMeta, setMeta } from '../db/metaRepository.js';
import { deleteAllPlayers } from '../db/playerRepository.js';

/**
 * Riot encrypts PUUIDs per application: players stored with another API key's app may be
 * rejected (400). When the key changes, forget the player pool (games are kept) and re-sample it.
 * Only a hash of the key is stored, never the key itself.
 */
export function resetPlayersIfKeyChanged(apiKey: string) {
  const fingerprint = createHash('sha256').update(apiKey).digest('hex').slice(0, 16);
  const previous = getMeta('api_key_fingerprint');
  if (previous && previous !== fingerprint) {
    deleteAllPlayers();
    console.log('[collector] API key changed: player pool cleared, it will be re-sampled (games are kept)');
  }
  setMeta('api_key_fingerprint', fingerprint);
}
