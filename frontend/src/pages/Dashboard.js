import React, { useState, useEffect } from 'react';
import { Navbar } from '@/components/Navbar';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Slider } from '@/components/ui/slider';
import { Label } from '@/components/ui/label';
import { UserPlus, MapPin, Loader2 } from 'lucide-react';
import axios from 'axios';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';

const API_URL = process.env.REACT_APP_BACKEND_URL + '/api';

export const Dashboard = () => {
  const navigate = useNavigate();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [radiusKm, setRadiusKm] = useState(50);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [sendingRequests, setSendingRequests] = useState({});

  useEffect(() => {
    fetchSuggestions();
  }, [radiusKm]);

  const fetchSuggestions = async (pageNum = 1) => {
    setLoading(true);
    try {
      const response = await axios.get(`${API_URL}/users/suggestions`, {
        params: { radius_km: radiusKm, page: pageNum, limit: 20 }
      });
      
      if (pageNum === 1) {
        setUsers(response.data.users);
      } else {
        setUsers(prev => [...prev, ...response.data.users]);
      }
      
      setHasMore(response.data.has_more);
      setPage(pageNum);
    } catch (error) {
      toast.error('Failed to fetch user suggestions');
    } finally {
      setLoading(false);
    }
  };

  const handleSendRequest = async (userId) => {
    setSendingRequests(prev => ({ ...prev, [userId]: true }));
    try {
      await axios.post(`${API_URL}/friends/request`, null, {
        params: { to_user_id: userId }
      });
      toast.success('Friend request sent!');
      // Remove user from suggestions
      setUsers(prev => prev.filter(u => u.id !== userId));
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to send request');
    } finally {
      setSendingRequests(prev => ({ ...prev, [userId]: false }));
    }
  };

  const loadMore = () => {
    if (!loading && hasMore) {
      fetchSuggestions(page + 1);
    }
  };

  return (
    <div className="min-h-screen" style={{ background: 'linear-gradient(135deg, #e0f7fa 0%, #b2ebf2 50%, #80deea 100%)' }}>
      <Navbar />
      
      <div className="pt-20 px-4 sm:px-6 lg:px-8 pb-10">
        <div className="max-w-7xl mx-auto">
          {/* Header */}
          <div className="mb-8">
            <h1 className="text-4xl font-bold mb-2" style={{ fontFamily: 'Space Grotesk, sans-serif', color: '#006064' }} data-testid="dashboard-title">
              Discover People
            </h1>
            <p className="text-cyan-700">Find and connect with people near you</p>
          </div>
          
          {/* Radius Filter */}
          <Card className="mb-6 backdrop-blur-sm bg-white/80 border-cyan-200" data-testid="radius-filter-card">
            <CardContent className="pt-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <Label className="text-cyan-900">Search Radius</Label>
                  <Badge variant="secondary" data-testid="radius-value">{radiusKm} km</Badge>
                </div>
                <Slider
                  data-testid="radius-slider"
                  value={[radiusKm]}
                  onValueChange={(val) => setRadiusKm(val[0])}
                  min={5}
                  max={500}
                  step={5}
                  className="w-full"
                />
              </div>
            </CardContent>
          </Card>
          
          {/* User Grid */}
          {loading && page === 1 ? (
            <div className="flex justify-center items-center h-64" data-testid="loading-spinner">
              <Loader2 className="w-8 h-8 animate-spin text-cyan-600" />
            </div>
          ) : users.length === 0 ? (
            <div className="text-center py-20" data-testid="no-users-message">
              <p className="text-xl text-cyan-800">No users found in your area</p>
              <p className="text-cyan-600 mt-2">Try increasing the search radius</p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6" data-testid="users-grid">
                {users.map((user) => (
                  <Card 
                    key={user.id} 
                    data-testid={`user-card-${user.id}`}
                    className="backdrop-blur-sm bg-white/80 border-cyan-200 hover:shadow-lg hover:scale-105 transition-all duration-200"
                  >
                    <CardContent className="pt-6">
                      <div className="flex flex-col items-center text-center">
                        <Avatar className="h-24 w-24 mb-4 ring-4 ring-cyan-200">
                          <AvatarImage src={user.profile_picture} />
                          <AvatarFallback className="bg-cyan-600 text-white text-2xl">
                            {user.name?.charAt(0)?.toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        
                        <h3 className="font-bold text-lg text-cyan-900" data-testid={`user-name-${user.id}`}>
                          {user.name}
                        </h3>
                        
                        {user.username && (
                          <p className="text-sm text-cyan-600" data-testid={`user-username-${user.id}`}>@{user.username}</p>
                        )}
                        
                        <div className="flex items-center gap-2 mt-2 text-sm text-cyan-700">
                          <Badge variant="outline" className="border-cyan-400">{user.age} yrs</Badge>
                          <Badge variant="outline" className="border-cyan-400 capitalize">{user.gender}</Badge>
                        </div>
                        
                        {user.distance_km && (
                          <div className="flex items-center gap-1 mt-2 text-sm text-cyan-600" data-testid={`user-distance-${user.id}`}>
                            <MapPin className="w-4 h-4" />
                            <span>{user.distance_km} km away</span>
                          </div>
                        )}
                        
                        {user.bio && (
                          <p className="text-sm text-cyan-700 mt-3 line-clamp-2" data-testid={`user-bio-${user.id}`}>
                            {user.bio}
                          </p>
                        )}
                      </div>
                    </CardContent>
                    
                    <CardFooter className="flex gap-2">
                      <Button
                        onClick={() => navigate(`/user/${user.id}`)}
                        data-testid={`view-profile-${user.id}`}
                        variant="outline"
                        className="flex-1 border-cyan-600 text-cyan-600 hover:bg-cyan-50"
                      >
                        View Profile
                      </Button>
                      <Button
                        onClick={() => handleSendRequest(user.id)}
                        data-testid={`send-request-${user.id}`}
                        disabled={sendingRequests[user.id]}
                        className="flex-1 bg-cyan-600 hover:bg-cyan-700 text-white"
                      >
                        {sendingRequests[user.id] ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <>
                            <UserPlus className="w-4 h-4 mr-2" />
                            Add Friend
                          </>
                        )}
                      </Button>
                    </CardFooter>
                  </Card>
                ))}
              </div>
              
              {/* Load More */}
              {hasMore && (
                <div className="flex justify-center mt-8">
                  <Button
                    onClick={loadMore}
                    data-testid="load-more-button"
                    disabled={loading}
                    className="bg-cyan-600 hover:bg-cyan-700 text-white px-8 py-6 rounded-xl"
                  >
                    {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Load More'}
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};