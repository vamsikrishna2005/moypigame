import React, { useState, useEffect } from 'react';
import { Smartphone, Copy, Check, QrCode, Wifi, Users, Globe, ExternalLink } from 'lucide-react';

interface DeviceInviteModalProps {
  roomCode?: string | null;
  onClose: () => void;
}

export const DeviceInviteModal: React.FC<DeviceInviteModalProps> = ({ roomCode, onClose }) => {
  const [networkInfo, setNetworkInfo] = useState<{
    lan_ip: string;
    port: number;
    web_url: string;
    ws_url: string;
    device_guide: string;
  } | null>(null);

  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    fetch('/api/auth/network-info')
      .then((res) => res.json())
      .then((data) => setNetworkInfo(data))
      .catch((err) => console.error(err));
  }, []);

  const isCloudOrCustomHost = typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1';
  const hostUrl = isCloudOrCustomHost ? window.location.origin : (networkInfo?.web_url || `http://${window.location.hostname}:8008`);
  const inviteLink = roomCode ? `${hostUrl}/?room=${roomCode}` : hostUrl;

  const copyInviteLink = () => {
    navigator.clipboard.writeText(inviteLink);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const copyRoomCode = () => {
    if (roomCode) {
      navigator.clipboard.writeText(roomCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700/80 rounded-3xl max-w-lg w-full p-6 shadow-2xl flex flex-col gap-4 animate-fade-in text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-cyan-500 to-blue-600 flex items-center justify-center shadow-lg text-white">
              <Smartphone className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-black text-white font-serif uppercase">
                Play on Different Mobiles
              </h2>
              <span className="text-xs text-cyan-400 font-semibold flex items-center gap-1">
                <Wifi className="w-3.5 h-3.5" /> Real-Time Cross-Device Play (Same Wi-Fi)
              </span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 text-sm font-bold"
          >
            ✕
          </button>
        </div>

        {/* Step-by-Step Instructions */}
        <div className="bg-slate-950/70 p-4 rounded-2xl border border-slate-800 flex flex-col gap-3 text-xs leading-relaxed">
          <div className="flex items-start gap-2.5">
            <span className="w-5 h-5 rounded-full bg-cyan-900/60 text-cyan-300 font-bold flex items-center justify-center shrink-0 border border-cyan-700">1</span>
            <span className="text-slate-300">
              Connect your other phones/tablets to the <strong>same Wi-Fi network</strong> as this computer.
            </span>
          </div>
          <div className="flex items-start gap-2.5">
            <span className="w-5 h-5 rounded-full bg-cyan-900/60 text-cyan-300 font-bold flex items-center justify-center shrink-0 border border-cyan-700">2</span>
            <span className="text-slate-300">
              On each mobile phone, open <strong>Chrome, Safari, or any browser</strong> and navigate to:
            </span>
          </div>

          {/* Primary Mobile URL Box */}
          <div className="bg-slate-900 p-3 rounded-xl border border-cyan-500/40 flex items-center justify-between gap-2 shadow-inner">
            <div className="truncate">
              <span className="text-[10px] text-slate-400 block font-mono">Mobile Browser Link:</span>
              <span className="font-mono font-bold text-yellow-400 text-sm tracking-wide select-all">
                {inviteLink}
              </span>
            </div>
            <button
              onClick={copyInviteLink}
              className="px-3 py-1.5 bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg font-bold text-xs flex items-center gap-1 transition shadow shrink-0"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedLink ? 'Copied!' : 'Copy Link'}</span>
            </button>
          </div>

          {roomCode && (
            <div className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-full bg-cyan-900/60 text-cyan-300 font-bold flex items-center justify-center shrink-0 border border-cyan-700">3</span>
              <div className="flex-1 flex items-center justify-between">
                <span className="text-slate-300">
                  Or enter room code: <strong className="text-yellow-400 font-mono text-sm">{roomCode}</strong>
                </span>
                <button
                  onClick={copyRoomCode}
                  className="px-2 py-0.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded border border-slate-700 text-[11px] font-bold transition flex items-center gap-1"
                >
                  {copiedCode ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedCode ? 'Copied' : 'Copy Code'}</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Real-time Multiplayer Highlights */}
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800/80 flex items-center gap-2">
            <Users className="w-4 h-4 text-emerald-400 shrink-0" />
            <div>
              <span className="font-bold text-slate-200 block text-[11px]">Private Hole Cards</span>
              <span className="text-[10px] text-slate-400">Only your phone sees your cards</span>
            </div>
          </div>
          <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800/80 flex items-center gap-2">
            <Globe className="w-4 h-4 text-cyan-400 shrink-0" />
            <div>
              <span className="font-bold text-slate-200 block text-[11px]">Sub-Second Sync</span>
              <span className="text-[10px] text-slate-400">Live actions & pot updates</span>
            </div>
          </div>
        </div>

        {/* Close Button */}
        <button
          onClick={onClose}
          className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold rounded-xl text-xs transition"
        >
          Got It, Ready to Play!
        </button>
      </div>
    </div>
  );
};
