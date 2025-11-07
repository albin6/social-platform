import React, { useState, useEffect } from 'react';
import { Navbar } from '@/components/Navbar';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { MessageSquare, Search, Loader2 } from 'lucide-react';
import axios from 'axios';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';

const API_URL = process.env.REACT_APP_BACKEND_URL + '/api';

export const Messages = () => {
  const navigate = useNavigate();
  const [friends, setFriends] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    fetchFriends();
  }, []);

  const fetchFriends = async () => {
    setLoading(true);
    try {
      const response = await axios.get(`${API_URL}/friends`);
      setFriends(response.data.friends);
    } catch (error) {
      toast.error('Failed to fetch friends');
    } finally {
      setLoading(false);
    }
  };

  const filteredFriends = friends.filter(friend => 
    friend.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    friend.username?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen" style={{ background: 'linear-gradient(135deg, #e0f7fa 0%, #b2ebf2 50%, #80deea 100%)' }}>
      <Navbar />
      
      <div className="pt-20 px-4 sm:px-6 lg:px-8 pb-10">
        <div className="max-w-4xl mx-auto">
          <div className="mb-8">
            <h1 className="text-4xl font-bold mb-2" style={{ fontFamily: 'Space Grotesk, sans-serif', color: '#006064' }} data-testid="messages-page-title">
              Messages
            </h1>
            <p className="text-cyan-700">Chat with your friends</p>
          </div>
          
          {/* Search */}
          <div className="mb-6">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-cyan-600" />
              <Input
                type="text"
                placeholder="Search friends..."
                data-testid="search-friends-input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 bg-white/80 border-cyan-300"
              />
            </div>
          </div>
          
          {/* Friends List */}
          {loading ? (
            <div className="flex justify-center py-20" data-testid="messages-loading">
              <Loader2 className="w-8 h-8 animate-spin text-cyan-600" />
            </div>
          ) : filteredFriends.length === 0 ? (
            <div className="text-center py-20" data-testid="no-friends-to-chat">
              <MessageSquare className="w-16 h-16 mx-auto mb-4 text-cyan-400" />
              <p className="text-xl text-cyan-800">No friends to chat with</p>
              <p className="text-cyan-600 mt-2">Add friends to start messaging!</p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredFriends.map((friend) => (
                <Card
                  key={friend.id}
                  onClick={() => navigate(`/chat/${friend.id}`)}
                  data-testid={`chat-card-${friend.id}`}
                  className="backdrop-blur-sm bg-white/80 border-cyan-200 cursor-pointer hover:shadow-lg hover:scale-[1.02] transition-all p-4"
                >
                  <div className="flex items-center gap-4">
                    <div className="relative">
                      <Avatar className="h-14 w-14 ring-2 ring-cyan-200">
                        <AvatarImage src={friend.profile_picture} />
                        <AvatarFallback className="bg-cyan-600 text-white text-xl">
                          {friend.name?.charAt(0)?.toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className={`absolute bottom-0 right-0 w-4 h-4 rounded-full border-2 border-white ${friend.is_online ? 'bg-green-500' : 'bg-gray-400'}`} />
                    </div>
                    
                    <div className="flex-1 min-w-0">
                      <h3 className="font-bold text-cyan-900 truncate" data-testid={`chat-friend-name-${friend.id}`}>
                        {friend.name}
                      </h3>
                      {friend.username && (
                        <p className="text-sm text-cyan-600 truncate">@{friend.username}</p>
                      )}
                    </div>
                    
                    <div className="text-right">
                      <span className="text-xs text-cyan-600">
                        {friend.is_online ? 'Online' : 'Offline'}
                      </span>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
