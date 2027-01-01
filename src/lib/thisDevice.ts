/** What this device is called in the list of devices. */

import * as Device from 'expo-device';

import { desktop } from '@/desktop/bridge';

export const deviceKind = desktop ? 'computer' : 'phone';
export const deviceName = desktop?.name || Device.deviceName || Device.modelName || 'Phone';
