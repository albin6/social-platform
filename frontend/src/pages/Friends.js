import React, { useState, useEffect } from 'react';
import { Navbar } from '@/components/Navbar';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { MessageSquare, Video, Check, X, Loader2, Users as UsersIcon } from 'lucide-react';
import axios from 'axios';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';

const API_URL = process.env.REACT_APP_BACKEND_URL + '/api';

export const Friends = () => {
  const navigate = useNavigate();
  const [friends, setFriends] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processingRequests, setProcessingRequests] = useState({});

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [friendsRes, requestsRes] = await Promise.all([
        axios.get(`${API_URL}/friends`),
        axios.get(`${API_URL}/friends/requests`)
      ]);
      
      setFriends(friendsRes.data.friends);
      setRequests(requestsRes.data.requests);
    } catch (error) {
      toast.error('Failed to fetch data');
    } finally {
      setLoading(false);
    }
  };

  const handleAcceptRequest = async (requestId) => {
    setProcessingRequests(prev => ({ ...prev, [requestId]: true }));
    try {
      await axios.put(`${API_URL}/friends/request/${requestId}/accept`);
      toast.success('Friend request accepted!');
      fetchData();
    } catch (error) {
      toast.error('Failed to accept request');
    } finally {
      setProcessingRequests(prev => ({ ...prev, [requestId]: false }));
    }
  };

  const handleRejectRequest = async (requestId) => {
    setProcessingRequests(prev => ({ ...prev, [requestId]: true }));
    try {
      await axios.put(`${API_URL}/friends/request/${requestId}/reject`);
      toast.success('Friend request rejected');
      setRequests(prev => prev.filter(r => r.id !== requestId));
    } catch (error) {
      toast.error('Failed to reject request');
    } finally {
      setProcessingRequests(prev => ({ ...prev, [requestId]: false }));
    }
  };

  return (
    <div className="min-h-screen" style={{ background: 'linear-gradient(135deg, #e0f7fa 0%, #b2ebf2 50%, #80deea 100%)' }}>
      <Navbar />
      
      <div className="pt-20 px-4 sm:px-6 lg:px-8 pb-10">
        <div className="max-w-6xl mx-auto">
          <div className="mb-8">
            <h1 className="text-4xl font-bold mb-2" style={{ fontFamily: 'Space Grotesk, sans-serif', color: '#006064' }} data-testid="friends-page-title">
              Friends
            </h1>
            <p className="text-cyan-700">Manage your connections</p>
          </div>
          
          <Tabs defaultValue="friends" className="w-full" data-testid="friends-tabs">
            <TabsList className="grid w-full max-w-md grid-cols-2 mb-6">
              <TabsTrigger value="friends" data-testid="tab-friends">
                My Friends ({friends.length})
              </TabsTrigger>
              <TabsTrigger value="requests" data-testid="tab-requests">
                Requests 
                {requests.length > 0 && (
                  <Badge className="ml-2 bg-red-500" data-testid="requests-badge">{requests.length}</Badge>
                )}
              </TabsTrigger>
            </TabsList>
            
            <TabsContent value="friends" data-testid="friends-list">
              {loading ? (
                <div className="flex justify-center py-20" data-testid="friends-loading">
                  <Loader2 className="w-8 h-8 animate-spin text-cyan-600" />
                </div>
              ) : friends.length === 0 ? (
                <div className="text-center py-20" data-testid="no-friends">
                  <UsersIcon className="w-16 h-16 mx-auto mb-4 text-cyan-400" />
                  <p className="text-xl text-cyan-800">No friends yet</p>
                  <p className="text-cyan-600 mt-2">Start connecting with people!</p>
                  <Button onClick={() => navigate('/dashboard')} className="mt-4 bg-cyan-600 hover:bg-cyan-700" data-testid="go-discover-button">
                    Discover People
                  </Button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {friends.map((friend) => (
                    <Card key={friend.id} className="backdrop-blur-sm bg-white/80 border-cyan-200" data-testid={`friend-card-${friend.id}`}>
                      <CardContent className="pt-6">
                        <div className="flex items-center gap-4">
                          <Avatar className="h-16 w-16 ring-2 ring-cyan-200">
                            <AvatarImage src={friend.profile_picture} />
                            <AvatarFallback className="bg-cyan-600 text-white text-xl">
                              {friend.name?.charAt(0)?.toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          
                          <div className="flex-1 min-w-0">
                            <h3 className="font-bold text-cyan-900 truncate" data-testid={`friend-name-${friend.id}`}>
                              {friend.name}
                            </h3>
                            {friend.username && (
                              <p className="text-sm text-cyan-600 truncate">@{friend.username}</p>
                            )}
                            <div className="flex items-center gap-1 mt-1">
                              <div className={`w-2 h-2 rounded-full ${friend.is_online ? 'bg-green-500' : 'bg-gray-400'}`} />
                              <span className="text-xs text-cyan-700">
                                {friend.is_online ? 'Online' : 'Offline'}
                              </span>
                            </div>
                          </div>
                        </div>
                        
                        <div className="flex gap-2 mt-4">
                          <Button
                            onClick={() => navigate(`/chat/${friend.id}`)}
                            data-testid={`message-friend-${friend.id}`}
                            className="flex-1 bg-cyan-600 hover:bg-cyan-700 text-white"
                            size="sm"
                          >
                            <MessageSquare className="w-4 h-4 mr-1" />
                            Message
                          </Button>
                          <Button
                            onClick={() => {/* Trigger video call */}}
                            data-testid={`call-friend-${friend.id}`}
                            variant="outline"
                            className="flex-1 border-cyan-600 text-cyan-600 hover:bg-cyan-50"
                            size="sm"
                          >
                            <Video className="w-4 h-4 mr-1" />
                            Call
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>
            
            <TabsContent value="requests" data-testid="requests-list">
              {loading ? (
                <div className="flex justify-center py-20" data-testid="requests-loading">
                  <Loader2 className="w-8 h-8 animate-spin text-cyan-600" />
                </div>
              ) : requests.length === 0 ? (
                <div className="text-center py-20" data-testid="no-requests">
                  <p className="text-xl text-cyan-800">No pending requests</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {requests.map((request) => (
                    <Card key={request.id} className="backdrop-blur-sm bg-white/80 border-cyan-200" data-testid={`request-card-${request.id}`}>
                      <CardContent className="pt-6">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-4">
                            <Avatar className="h-14 w-14 ring-2 ring-cyan-200">
                              <AvatarImage src={request.sender?.profile_picture} />
                              <AvatarFallback className="bg-cyan-600 text-white">
                                {request.sender?.name?.charAt(0)?.toUpperCase()}
                              </AvatarFallback>
                            </Avatar>
                            
                            <div>
                              <h3 className="font-bold text-cyan-900" data-testid={`request-sender-name-${request.id}`}>
                                {request.sender?.name}
                              </h3>
                              {request.sender?.username && (
                                <p className="text-sm text-cyan-600">@{request.sender?.username}</p>
                              )}
                              <p className="text-xs text-cyan-500 mt-1">
                                {new Date(request.created_at).toLocaleDateString()}
                              </p>
                            </div>
                          </div>
                          
                          <div className="flex gap-2">
                            <Button
                              onClick={() => handleAcceptRequest(request.id)}
                              data-testid={`accept-request-${request.id}`}
                              disabled={processingRequests[request.id]}
                              className="bg-green-600 hover:bg-green-700 text-white"
                              size="sm"
                            >
                              {processingRequests[request.id] ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <Check className="w-4 h-4" />
                              )}
                            </Button>
                            <Button
                              onClick={() => handleRejectRequest(request.id)}
                              data-testid={`reject-request-${request.id}`}
                              disabled={processingRequests[request.id]}
                              variant="destructive"
                              size="sm"
                            >
                              {processingRequests[request.id] ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <X className="w-4 h-4" />
                              )}
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
};