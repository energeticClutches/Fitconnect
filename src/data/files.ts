/** Files leaving and entering the app: always through the system share sheet or picker, never a network. */
import { Platform } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import * as Print from 'expo-print';

const shareText = async (name: string, mimeType: string, content: string) => {
  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(new Blob([content], { type: mimeType }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
    return;
  }
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  file.write(content);
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: name });
};

export const shareCsv = (name: string, csv: string) => shareText(name, 'text/csv', csv);
export const shareJson = (name: string, json: string) => shareText(name, 'application/json', json);

export const sharePdf = async (name: string, html: string) => {
  if (Platform.OS === 'web') {
    // printToFileAsync prints the current page on web, so the report gets a page of its own.
    const page = window.open('', '_blank');
    if (!page) throw new Error('Allow pop-ups to open the report.');
    page.document.write(html);
    page.document.close();
    page.print();
    return;
  }
  const { uri } = await Print.printToFileAsync({ html });
  const target = new File(Paths.cache, name);
  if (target.exists) target.delete();
  new File(uri).move(target);
  await Sharing.shareAsync(new File(Paths.cache, name).uri, { mimeType: 'application/pdf', dialogTitle: name });
};

/** The chosen file's text, or null if the user backed out. */
export const pickJson = async (): Promise<string | null> => {
  const picked = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain', 'application/octet-stream'], copyToCacheDirectory: true });
  if (picked.canceled) return null;
  const asset = picked.assets[0];
  if (Platform.OS === 'web') return asset.file ? asset.file.text() : null;
  return new File(asset.uri).text();
};

/**
 * Keeps a chosen photo. The picker hands back a cache path, and the system may clear
 * the cache at any time, which used to leave a profile with a broken picture.
 */
export const keepPhoto = (uri: string): string => {
  if (Platform.OS === 'web') return uri;
  const folder = new Directory(Paths.document, 'profile');
  if (!folder.exists) folder.create({ intermediates: true });
  const target = new File(folder, `photo-${Date.now()}.jpg`);
  new File(uri).copy(target);
  for (const old of folder.list()) if (old.uri !== target.uri) old.delete();
  return target.uri;
};

export const readPhoto = async (uri: string | null): Promise<string | null> => {
  if (!uri || Platform.OS === 'web' || uri.startsWith('preset:')) return null;
  try {
    const file = new File(uri);
    return file.exists ? await file.base64() : null;
  } catch {
    return null;
  }
};

export const writePhoto = (base64: string): string | null => {
  if (Platform.OS === 'web') return `data:image/jpeg;base64,${base64}`;
  const temp = new File(Paths.cache, 'restored-photo.jpg');
  if (temp.exists) temp.delete();
  temp.create();
  temp.write(base64, { encoding: 'base64' });
  return keepPhoto(temp.uri);
};
