import React, { useState, useEffect, useRef } from 'react';
import { useSocket } from '@/context/SocketContext';
import { useAuth } from '@/context/AuthContext';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Mic, MicOff, Video, VideoOff, PhoneOff, Minimize2, MonitorUp, Phone } from 'lucide-react';
import SimplePeer from 'simple-peer';
import { toast } from 'sonner';

export const VideoCallModal = () => {
  const { socket } = useSocket();
  const { user } = useAuth();
  const [callState, setCallState] = useState(null); // null, 'incoming', 'outgoing', 'active'
  const [caller, setCaller] = useState(null);
  const [callId, setCallId] = useState(null);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [callStartTime, setCallStartTime] = useState(null);
  
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const peerRef = useRef(null);
  const localStreamRef = useRef(null);

  useEffect(() => {
    if (socket) {
      socket.on('incoming_call', handleIncomingCall);
      socket.on('call_answered', handleCallAnswered);
      socket.on('ice_candidate', handleIceCandidate);
      socket.on('call_rejected', handleCallRejected);
      socket.on('call_ended', handleCallEnded);
      
      return () => {
        socket.off('incoming_call', handleIncomingCall);
        socket.off('call_answered', handleCallAnswered);
        socket.off('ice_candidate', handleIceCandidate);
        socket.off('call_rejected', handleCallRejected);
        socket.off('call_ended', handleCallEnded);
      };
    }
  }, [socket]);

  const handleIncomingCall = (data) => {
    setCallState('incoming');
    setCallId(data.call_id);
    setCaller({ id: data.from_user_id, offer: data.offer });
    // Play ringtone
    const audio = new Audio('/ringtone.mp3');
    audio.play().catch(() => {});
  };

  const handleCallAnswered = async (data) => {
    if (peerRef.current) {
      peerRef.current.signal(data.answer);
      setCallState('active');
      setCallStartTime(Date.now());
    }
  };

  const handleIceCandidate = (data) => {
    if (peerRef.current) {
      peerRef.current.signal(data.candidate);
    }
  };

  const handleCallRejected = () => {
    toast.error('Call was rejected');
    endCall();
  };

  const handleCallEnded = () => {
    toast.info('Call ended');
    endCall();
  };

  const getMediaStream = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true
      });
      localStreamRef.current = stream;
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }
      return stream;
    } catch (error) {
      toast.error('Failed to access camera/microphone');
      throw error;
    }
  };

  const acceptCall = async () => {
    try {
      const stream = await getMediaStream();
      
      const peer = new SimplePeer({
        initiator: false,
        trickle: true,
        stream: stream
      });

      peer.on('signal', (data) => {
        if (socket) {
          if (data.type === 'answer') {
            socket.emit('call_answer', {
              call_id: callId,
              answer: data,
              from_user_id: user.id
            });
          } else {
            socket.emit('call_ice_candidate', {
              to_user_id: caller.id,
              candidate: data
            });
          }
        }
      });

      peer.on('stream', (remoteStream) => {
        if (remoteVideoRef.current) {
          remoteVideoRef.current.srcObject = remoteStream;
        }
      });

      peer.signal(caller.offer);
      peerRef.current = peer;
      setCallState('active');
      setCallStartTime(Date.now());
    } catch (error) {
      rejectCall();
    }
  };

  const rejectCall = () => {
    if (socket && callId) {
      socket.emit('call_reject', { call_id: callId });
    }
    endCall();
  };

  const toggleMute = () => {
    if (localStreamRef.current) {
      const audioTrack = localStreamRef.current.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        setIsMuted(!audioTrack.enabled);
      }
    }
  };

  const toggleVideo = () => {
    if (localStreamRef.current) {
      const videoTrack = localStreamRef.current.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        setIsVideoOff(!videoTrack.enabled);
      }
    }
  };

  const endCall = () => {
    if (socket && callId && callState === 'active') {
      const duration = callStartTime ? Math.floor((Date.now() - callStartTime) / 1000) : 0;
      socket.emit('call_end', {
        call_id: callId,
        duration: duration,
        from_user_id: user?.id
      });
    }

    if (peerRef.current) {
      peerRef.current.destroy();
      peerRef.current = null;
    }

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach(track => track.stop());
      localStreamRef.current = null;
    }

    setCallState(null);
    setCaller(null);
    setCallId(null);
    setIsMuted(false);
    setIsVideoOff(false);
    setIsMinimized(false);
    setCallStartTime(null);
  };

  if (!callState) return null;

  return (
    <Dialog open={!!callState} onOpenChange={(open) => !open && callState === 'incoming' && rejectCall()}>
      <DialogContent 
        data-testid="video-call-modal"
        className={`${
          isMinimized 
            ? 'max-w-xs bottom-4 right-4 fixed top-auto left-auto transform-none' 
            : 'max-w-4xl'
        } bg-gray-900 border-none p-0 overflow-hidden`}
      >
        {callState === 'incoming' && (
          <div className="p-8 flex flex-col items-center text-white" data-testid="incoming-call-screen">
            <Avatar className="h-32 w-32 mb-4">
              <AvatarImage src={caller?.profile_picture} />
              <AvatarFallback className="bg-cyan-600 text-white text-4xl">
                {caller?.name?.charAt(0)?.toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <h2 className="text-2xl font-bold mb-2">Incoming Call</h2>
            <p className="text-gray-300 mb-8">{caller?.name || 'Unknown'}</p>
            <div className="flex gap-4">
              <Button
                onClick={rejectCall}
                data-testid="reject-call-button"
                className="bg-red-600 hover:bg-red-700 rounded-full w-16 h-16"
              >
                <PhoneOff className="w-6 h-6" />
              </Button>
              <Button
                onClick={acceptCall}
                data-testid="accept-call-button"
                className="bg-green-600 hover:bg-green-700 rounded-full w-16 h-16"
              >
                <Phone className="w-6 h-6" />
              </Button>
            </div>
          </div>
        )}

        {callState === 'active' && (
          <div className="relative" data-testid="active-call-screen">
            {/* Remote Video */}
            <video
              ref={remoteVideoRef}
              data-testid="remote-video"
              autoPlay
              playsInline
              className="w-full h-96 bg-black object-cover"
            />
            
            {/* Local Video */}
            <video
              ref={localVideoRef}
              data-testid="local-video"
              autoPlay
              playsInline
              muted
              className="absolute top-4 right-4 w-32 h-24 bg-gray-800 rounded-lg object-cover border-2 border-cyan-500"
            />
            
            {/* Controls */}
            <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black/80 to-transparent" data-testid="call-controls">
              <div className="flex justify-center gap-4">
                <Button
                  onClick={toggleMute}
                  data-testid="toggle-mute-button"
                  className={`rounded-full w-12 h-12 ${isMuted ? 'bg-red-600' : 'bg-gray-700'}`}
                >
                  {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                </Button>
                <Button
                  onClick={toggleVideo}
                  data-testid="toggle-video-button"
                  className={`rounded-full w-12 h-12 ${isVideoOff ? 'bg-red-600' : 'bg-gray-700'}`}
                >
                  {isVideoOff ? <VideoOff className="w-5 h-5" /> : <Video className="w-5 h-5" />}
                </Button>
                <Button
                  onClick={endCall}
                  data-testid="end-call-button"
                  className="rounded-full w-12 h-12 bg-red-600 hover:bg-red-700"
                >
                  <PhoneOff className="w-5 h-5" />
                </Button>
                <Button
                  onClick={() => setIsMinimized(!isMinimized)}
                  data-testid="minimize-call-button"
                  className="rounded-full w-12 h-12 bg-gray-700"
                >
                  <Minimize2 className="w-5 h-5" />
                </Button>
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};