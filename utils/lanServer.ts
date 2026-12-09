import StaticServer from '@dr.pogodin/react-native-static-server';
import * as FileSystem from 'expo-file-system/legacy';
import * as Network from 'expo-network';

const PORT = 18080;
let server: StaticServer | null = null;
let shareDirectory: string | null = null;
let operation = Promise.resolve();
let shareNumber = 0;

async function clearShare() {
  if (server) {
    await server.stop();
    server = null;
  }
  if (shareDirectory) {
    await FileSystem.deleteAsync(shareDirectory, { idempotent: true });
    shareDirectory = null;
  }
}

export function startLanServer(localUri: string): Promise<string> {
  const start = operation.then(async () => {
    await clearShare();
    if (!FileSystem.cacheDirectory) throw new Error('局域网分享不可用');

    const directory = `${FileSystem.cacheDirectory}lan-share/`;
    const filename = `video-${Date.now()}-${++shareNumber}.mp4`;
    shareDirectory = directory;
    try {
      await FileSystem.deleteAsync(directory, { idempotent: true });
      await FileSystem.makeDirectoryAsync(directory);
      await FileSystem.copyAsync({ from: localUri, to: directory + filename });
      const ip = await Network.getIpAddressAsync();
      server = new StaticServer({
        fileDir: directory.replace(/^file:\/\//, ''),
        port: PORT,
        nonLocal: true,
      });
      await server.start();
      return `http://${ip}:${PORT}/${filename}`;
    } catch (error) {
      await clearShare();
      throw error;
    }
  });
  operation = start.then(() => undefined, () => undefined);
  return start;
}

export function stopLanServer(): Promise<void> {
  const stop = operation.then(clearShare);
  operation = stop.catch(() => undefined);
  return stop;
}
