// Browser adapter around Supabase's Realtime broadcast channels.
import { createClient } from '@supabase/supabase-js';

// Stable across reconnects and engine recreation in this page, but distinct in other tabs.
const pageOwner = Array.from(crypto.getRandomValues(new Uint8Array(16)), x => x.toString(16).padStart(2, '0')).join('');

window.TougeRealtime = class {
  constructor(track, room = "") {
    this.readyState = WebSocket.CONNECTING;
    this.bufferedAmount = 0;
    this.sendFailures = 0;
    this.id = Array.from(crypto.getRandomValues(new Uint8Array(16)), x => x.toString(16).padStart(2, '0')).join('');
    this.client = createClient(window.TOUGE_SUPABASE.url, window.TOUGE_SUPABASE.anonKey, {
      auth: {persistSession: false, autoRefreshToken: false, detectSessionInUrl: false}
    });
    this.channel = this.client.channel(`touge-free-v1-${track}${room ? `-room-${room}` : ""}`, {config: {broadcast: {self: false, ack: false}}});
    this.channel.on('broadcast', {event: 'car'}, ({payload}) => {
      if (!this.closed && payload && payload.id !== this.id && payload.owner !== pageOwner && (payload.type !== 'duel' || payload.target === this.id)) this.onmessage?.({data: JSON.stringify(payload)});
    });
    this.channel.subscribe(status => {
      if (this.closed) return;
      if (status === 'SUBSCRIBED') {
        this.readyState = WebSocket.OPEN;
        this.onopen?.();
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        this.close();
      }
    });
  }
  send(data) {
    if (this.readyState !== WebSocket.OPEN) return;
    let state; try { state = JSON.parse(data); } catch { return; }
    if (state.type !== 'state' && state.type !== 'chat' && state.type !== 'duel') return;
    // Positions are transient broadcast data, not stored in the database.
    void this.channel.send({type:'broadcast', event:'car', payload: {...state, id:this.id, owner:pageOwner}}).then(result => {
      if (this.closed) return;
      if (result === 'ok') this.sendFailures = 0;
      else if (++this.sendFailures >= 3) this.close();
    }).catch(() => { if (!this.closed && ++this.sendFailures >= 3) this.close(); });
  }
  close() {
    if (this.closed) return;
    this.closed = true;
    this.readyState = WebSocket.CLOSED;
    void this.client.removeChannel(this.channel);
    this.client.realtime.disconnect();
    this.onclose?.();
  }
};
