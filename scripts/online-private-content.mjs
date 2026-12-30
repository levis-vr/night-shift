import {mkdir, writeFile} from 'node:fs/promises';
import path from 'node:path';

export const PRIVATE_CONTENT_API_VERSION = 1;
export const FINAL_LETTER_MAX_BYTES = 64 * 1024;
const photoExtensions = {'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp'};

export function privatePhotoPath({id,afterChapter,contentType}) {
 if(typeof id!=='string'||!/^([a-z0-9][a-z0-9-]{0,63})$/u.test(id)
  ||!Number.isInteger(afterChapter)||afterChapter<1||afterChapter>8||!Object.hasOwn(photoExtensions,contentType))throw Error('Invalid private photo descriptor');
 return 'private/photos/'+id+'.'+photoExtensions[contentType];
}

export function privatePhotos(data) {
 return (data.media.photos ?? []).map((photo, index) => {
  const match = /^data:(image\/(?:png|jpeg|webp));base64,([\w+/=]+)$/u.exec(photo.dataUrl);
  if (!match) throw Error('Unsupported private photo format');
  const [, contentType, encoded] = match;
  const bytes = Buffer.from(encoded, 'base64');
  if (!bytes.length || bytes.length > 15 * 1024 * 1024) throw Error('Private photo must fit the 15 MiB delivery limit');
  const id = 'final-photo-' + (index + 1);
  return {id, afterChapter: 8, contentType, bytes};
 });
}

export function onlinePlayerData(data) {
 const {epilogueB64, keepsake, ...playerData} = data;
 if (typeof epilogueB64 !== 'string' || !epilogueB64
  || Buffer.byteLength(JSON.stringify({epilogueB64})) > FINAL_LETTER_MAX_BYTES) {
  throw Error('Signed letter is missing or exceeds the API response limit');
 }
 if (keepsake || data.media.voice) throw Error('Online delivery for this private keepsake or voice recording is not configured');
 const {photos, voice, ...media} = data.media;
 return {
  ...playerData,
  privateContentApiVersion: PRIVATE_CONTENT_API_VERSION,
  privatePhotoIds: privatePhotos(data).map(photo => photo.id),
  media: {...media, photos: [], voice: null}
 };
}

export async function writePrivatePhotos(data, gameDirectory) {
 const photos = privatePhotos(data);
 if (!photos.length) return {descriptors: [], files: []};
 await mkdir(path.join(gameDirectory, 'private', 'photos'), {recursive: true, mode: 0o700});
 const files = [];
 for (const {bytes, ...descriptor} of photos) {
  const file = privatePhotoPath(descriptor);
  await writeFile(path.join(gameDirectory, file), bytes, {mode: 0o600, flag: 'wx'});
  files.push(file);
 }
 return {descriptors: photos.map(({bytes, ...descriptor}) => descriptor), files};
}
