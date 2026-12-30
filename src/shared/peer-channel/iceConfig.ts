/**
 * RTCConfiguration builder. The STUN servers are the ones SayLo for Android uses. There is no TURN
 * server, because SayLo runs none: two networks that both hide behind a strict NAT cannot connect.
 */

const STUN_URLS = ['stun:stun.nextcloud.com:443', 'stun:stun.framasoft.org:3478'];

export function buildIceConfig(): RTCConfiguration {
  return { iceServers: [{ urls: STUN_URLS }] };
}
