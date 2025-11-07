import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Navbar } from '@/components/Navbar';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ArrowLeft, UserPlus, MessageSquare, Video, MapPin, Calendar, Loader2 } from 'lucide-react';
import axios from 'axios';
import { toast } from 'sonner';

const API_URL = process.env.REACT_APP_BACKEND_URL + '/api';

export const UserProfile = () => {
  const { userId } = useParams();
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sendingRequest, setSendingRequest] = useState(false);

  useEffect(() => {
    fetchUser();
  }, [userId]);

  const fetchUser = async () => {
    setLoading(true);
    try {
      const response = await axios.get(`${API_URL}/users/${userId}`);
      setUser(response.data);
    } catch (error) {
      toast.error('Failed to fetch user profile');
      navigate(-1);
    } finally {
      setLoading(false);
    }
  };

  const handleSendRequest = async () => {
    setSendingRequest(true);
    try {
      await axios.post(`${API_URL}/friends/request`, null, {
        params: { to_user_id: userId }
      });
      toast.success('Friend request sent!');
      navigate(-1);
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to send request');
    } finally {
      setSendingRequest(false);
    }
  };

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center" data-testid="user-profile-loading">
        <Loader2 className="w-8 h-8 animate-spin text-cyan-600" />
      </div>
    );
  }

  return (
    <div className="min-h-screen" style={{ background: 'linear-gradient(135deg, #e0f7fa 0%, #b2ebf2 50%, #80deea 100%)' }}>
      <Navbar />
      
      <div className="pt-20 px-4 sm:px-6 lg:px-8 pb-10">
        <div className="max-w-3xl mx-auto">
          <Button
            variant="ghost"
            onClick={() => navigate(-1)}
            data-testid="back-button"
            className="mb-6 text-cyan-700 hover:text-cyan-900"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back
          </Button>
          
          <Card className="backdrop-blur-sm bg-white/80 border-cyan-200 shadow-xl" data-testid="user-profile-card">
            <CardContent className="pt-8">
              <div className="flex flex-col items-center text-center mb-6">
                <Avatar className="h-32 w-32 mb-4 ring-4 ring-cyan-200">
                  <AvatarImage src={user.profile_picture} />
                  <AvatarFallback className="bg-cyan-600 text-white text-4xl">
                    {user.name?.charAt(0)?.toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                
                <h1 className="text-3xl font-bold text-cyan-900" style={{ fontFamily: 'Space Grotesk, sans-serif' }} data-testid="profile-name">
                  {user.name}
                </h1>
                
                {user.username && (
                  <p className="text-lg text-cyan-600 mt-1" data-testid="profile-username">@{user.username}</p>
                )}
                
                <div className="flex items-center gap-3 mt-4">
                  <Badge variant="outline" className="border-cyan-400 text-lg py-1">{user.age} years</Badge>
                  <Badge variant="outline" className="border-cyan-400 text-lg py-1 capitalize">{user.gender}</Badge>
                  {user.is_online !== undefined && (
                    <Badge className={user.is_online ? 'bg-green-500' : 'bg-gray-400'}>
                      {user.is_online ? 'Online' : 'Offline'}
                    </Badge>
                  )}
                </div>
              </div>
              
              {user.bio && (
                <div className="mb-6 p-4 bg-cyan-50 rounded-lg" data-testid="profile-bio">
                  <p className="text-cyan-900">{user.bio}</p>
                </div>
              )}
              
              <div className="space-y-3 mb-6">
                {user.created_at && (
                  <div className="flex items-center gap-2 text-cyan-700">
                    <Calendar className="w-5 h-5" />
                    <span>Joined {new Date(user.created_at).toLocaleDateString()}</span>
                  </div>
                )}
              </div>
              
              <div className="flex gap-3">
                <Button
                  onClick={handleSendRequest}
                  data-testid="send-friend-request-button"
                  disabled={sendingRequest}
                  className="flex-1 bg-cyan-600 hover:bg-cyan-700 text-white py-6 rounded-xl"
                >
                  {sendingRequest ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <>
                      <UserPlus className="w-5 h-5 mr-2" />
                      Add Friend
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};