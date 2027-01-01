/**
 * Keeps the Windows app up to date. A newer release is downloaded quietly and goes
 * in when the app is closed, or at once when the listener asks for a restart.
 * The release's latest.yml names the installer and the hash it must have.
 */

const { autoUpdater } = require('electron-updater');

autoUpdater.autoDownload = false;
autoUpdater.autoInstallOnAppQuit = true;
autoUpdater.logger = null;

let ready = false;
let downloading = null;

/** The newest version if it is newer than this one, otherwise null. */
async function find() {
  try {
    const result = await autoUpdater.checkForUpdates();
    return result?.isUpdateAvailable ? result.updateInfo.version : null;
  } catch (error) {
    // The installer joins a release after the APK, or never when its build fails.
    if (error.code === 'ERR_UPDATER_CHANNEL_FILE_NOT_FOUND') return null;
    throw error;
  }
}

/** Downloads what `find` found; `onProgress` gets a number from 0 to 1. */
function download(onProgress) {
  if (downloading) return downloading;
  const report = ({ percent }) => onProgress(percent / 100);
  autoUpdater.on('download-progress', report);
  downloading = autoUpdater
    .downloadUpdate()
    .then(() => {
      ready = true;
    })
    .finally(() => {
      autoUpdater.off('download-progress', report);
      downloading = null;
    });
  return downloading;
}

/** Closes the app, puts the new version in without questions, and opens it again. */
function install() {
  if (!ready) throw new Error('No update has been downloaded');
  autoUpdater.quitAndInstall(true, true);
}

// Each failure also reaches whoever called; without a listener it would stop the app.
autoUpdater.on('error', (error) => console.warn('Update failed', error.message));

module.exports = { find, download, install };
