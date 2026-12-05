import * as signalR from '@microsoft/signalr';
import { env } from './env';
import { tokenStorage } from './tokenStorage';

export function createHubConnection(hubPath: '/hubs/notifications' | '/hubs/proctoring' | '/hubs/liveclass' | '/hubs/presence'): signalR.HubConnection {
  return new signalR.HubConnectionBuilder()
    .withUrl(`${env.apiBaseUrl}${hubPath}`, {
      accessTokenFactory: () => tokenStorage.getAccessToken() ?? '',
      transport: signalR.HttpTransportType.WebSockets | signalR.HttpTransportType.LongPolling,
      withCredentials: true,
    })
    .withAutomaticReconnect([0, 2000, 5000, 10000, 30000])
    .configureLogging(signalR.LogLevel.Warning)
    .build();
}
