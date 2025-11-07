import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Navbar } from '@/components/Navbar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ArrowLeft, Send, Video, Check, CheckCheck, Loader2 } from 'lucide-react';
import axios from 'axios';
import { toast } from 'sonner';
import { useAuth } from '@/context/AuthContext';
import { useSocket } from '@/context/SocketContext';

const API_URL = process.env.REACT_APP_BACKEND_URL + '/api';

export const ChatWindow = () => {
  const { friendId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { socket } = useSocket();
  const [friend, setFriend] = useState(null);
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef(null);
  const typingTimeoutRef = useRef(null);

  useEffect(() => {
    fetchFriend();
    fetchMessages();
  }, [friendId]);

  useEffect(() => {
    if (socket && user) {
      socket.on('receive_message', handleReceiveMessage);
      socket.on('user_typing', handleUserTyping);
      socket.on('user_stop_typing', handleUserStopTyping);
      socket.on('message_read_receipt', handleMessageRead);
      
      return () => {
        socket.off('receive_message', handleReceiveMessage);
        socket.off('user_typing', handleUserTyping);
        socket.off('user_stop_typing', handleUserStopTyping);
        socket.off('message_read_receipt', handleMessageRead);
      };
    }
  }, [socket, user]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const fetchFriend = async () => {
    try {
      const response = await axios.get(`${API_URL}/users/${friendId}`);
      setFriend(response.data);
    } catch (error) {
      toast.error('Failed to fetch friend details');
      navigate('/messages');
    }
  };

  const fetchMessages = async () => {
    setLoading(true);
    try {
      const response = await axios.get(`${API_URL}/messages/${friendId}`);
      setMessages(response.data.messages);
    } catch (error) {
      toast.error('Failed to fetch messages');
    } finally {
      setLoading(false);
    }
  };

  const handleReceiveMessage = (message) => {
    if (message.from_user_id === friendId) {
      setMessages(prev => [...prev, message]);
      // Mark as read
      if (socket) {
        socket.emit('message_read', {
          message_id: message.id,
          from_user_id: user.id
        });
      }
    }
  };

  const handleUserTyping = (data) => {
    if (data.user_id === friendId) {
      setIsTyping(true);
    }
  };

  const handleUserStopTyping = (data) => {
    if (data.user_id === friendId) {
      setIsTyping(false);
    }
  };

  const handleMessageRead = (data) => {
    setMessages(prev => prev.map(msg => 
      msg.id === data.message_id ? { ...msg, status: 'read' } : msg
    ));
  };

  const handleTyping = () => {
    if (socket) {
      socket.emit('typing_start', {
        from_user_id: user.id,
        to_user_id: friendId
      });
      
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
      
      typingTimeoutRef.current = setTimeout(() => {
        socket.emit('typing_stop', {
          from_user_id: user.id,
          to_user_id: friendId
        });
      }, 1000);
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!newMessage.trim() || !socket) return;

    const messageContent = newMessage.trim();
    setNewMessage('');
    setSending(true);

    try {
      socket.emit('send_message', {
        from_user_id: user.id,
        to_user_id: friendId,
        content: messageContent
      });
      
      // Optimistically add message
      const tempMessage = {
        id: Date.now().toString(),
        from_user_id: user.id,
        to_user_id: friendId,
        content: messageContent,
        status: 'sent',
        created_at: new Date().toISOString()
      };
      setMessages(prev => [...prev, tempMessage]);
    } catch (error) {
      toast.error('Failed to send message');
    } finally {
      setSending(false);
    }
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const getMessageStatus = (message) => {
    if (message.from_user_id !== user.id) return null;
    
    if (message.status === 'read') {
      return <CheckCheck className="w-4 h-4 text-blue-500" />;
    } else if (message.status === 'delivered') {
      return <CheckCheck className="w-4 h-4 text-gray-500" />;
    } else {
      return <Check className="w-4 h-4 text-gray-500" />;
    }
  };

  if (loading || !friend) {
    return (
      <div className="min-h-screen flex items-center justify-center" data-testid="chat-loading">
        <Loader2 className="w-8 h-8 animate-spin text-cyan-600" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col" style={{ background: 'linear-gradient(135deg, #e0f7fa 0%, #b2ebf2 50%, #80deea 100%)' }}>
      <Navbar />
      
      {/* Chat Header */}
      <div className="fixed top-16 left-0 right-0 z-40 backdrop-blur-xl bg-white/80 border-b border-cyan-200 shadow-sm" data-testid="chat-header">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => navigate('/messages')} data-testid="back-to-messages-button">
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <Avatar className="h-10 w-10">
              <AvatarImage src={friend.profile_picture} />
              <AvatarFallback className="bg-cyan-600 text-white">
                {friend.name?.charAt(0)?.toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div>
              <h2 className="font-bold text-cyan-900" data-testid="chat-friend-name">{friend.name}</h2>
              <p className="text-xs text-cyan-600">
                {friend.is_online ? 'Online' : 'Offline'}
              </p>
            </div>
          </div>
          <Button variant="ghost" size="icon" data-testid="start-video-call-button">
            <Video className="w-5 h-5 text-cyan-600" />
          </Button>
        </div>
      </div>
      
      {/* Messages Area */}
      <div className="flex-1 pt-32 pb-24 px-4">
        <div className="max-w-4xl mx-auto">
          <div className="space-y-4" data-testid="messages-container">
            {messages.map((message) => {
              const isSent = message.from_user_id === user.id;
              return (
                <div
                  key={message.id}
                  data-testid={`message-${message.id}`}
                  className={`flex ${isSent ? 'justify-end' : 'justify-start'} animate-fade-in`}
                >
                  <div className={`max-w-md px-4 py-2 rounded-2xl backdrop-blur-sm ${
                    isSent 
                      ? 'bg-cyan-600 text-white rounded-br-none' 
                      : 'bg-white/80 text-cyan-900 rounded-bl-none'
                  }`}>
                    <p className="text-sm break-words">{message.content}</p>
                    <div className="flex items-center justify-end gap-1 mt-1">
                      <span className="text-xs opacity-70">
                        {new Date(message.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                      {getMessageStatus(message)}
                    </div>
                  </div>
                </div>
              );
            })}
            {isTyping && (
              <div className="flex justify-start" data-testid="typing-indicator">
                <div className="bg-white/80 px-4 py-3 rounded-2xl rounded-bl-none backdrop-blur-sm">
                  <div className="flex gap-1">
                    <div className="w-2 h-2 bg-cyan-600 rounded-full typing-dot" />
                    <div className="w-2 h-2 bg-cyan-600 rounded-full typing-dot" />
                    <div className="w-2 h-2 bg-cyan-600 rounded-full typing-dot" />
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        </div>
      </div>
      
      {/* Input Area */}
      <div className="fixed bottom-0 left-0 right-0 backdrop-blur-xl bg-white/80 border-t border-cyan-200 p-4" data-testid="message-input-area">
        <form onSubmit={handleSendMessage} className="max-w-4xl mx-auto flex gap-2">
          <Input
            type="text"
            placeholder="Type a message..."
            data-testid="message-input"
            value={newMessage}
            onChange={(e) => {
              setNewMessage(e.target.value);
              handleTyping();
            }}
            className="flex-1 bg-white/50 border-cyan-300"
          />
          <Button
            type="submit"
            data-testid="send-message-button"
            disabled={!newMessage.trim() || sending}
            className="bg-cyan-600 hover:bg-cyan-700 text-white"
          >
            {sending ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
          </Button>
        </form>
      </div>
    </div>
  );
};