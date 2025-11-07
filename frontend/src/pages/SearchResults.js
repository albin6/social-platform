import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Navbar } from '@/components/Navbar';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { UserPlus, Loader2, Search } from 'lucide-react';
import axios from 'axios';
import { toast } from 'sonner';

const API_URL = process.env.REACT_APP_BACKEND_URL + '/api';

export const SearchResults = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const query = searchParams.get('q');
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sendingRequests, setSendingRequests] = useState({});

  useEffect(() => {
    if (query) {
      searchUsers();
    }
  }, [query]);

  const searchUsers = async () => {
    setLoading(true);
    try {
      const response = await axios.get(`${API_URL}/users/search`, {
        params: { q: query }
      });
      setUsers(response.data.users);
    } catch (error) {
      toast.error('Search failed');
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
      setUsers(prev => prev.filter(u => u.id !== userId));
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to send request');
    } finally {
      setSendingRequests(prev => ({ ...prev, [userId]: false }));
    }
  };

  return (
    <div className="min-h-screen" style={{ background: 'linear-gradient(135deg, #e0f7fa 0%, #b2ebf2 50%, #80deea 100%)' }}>
      <Navbar />
      
      <div className="pt-20 px-4 sm:px-6 lg:px-8 pb-10">
        <div className="max-w-7xl mx-auto">
          <div className="mb-8">
            <h1 className="text-4xl font-bold mb-2" style={{ fontFamily: 'Space Grotesk, sans-serif', color: '#006064' }} data-testid="search-results-title">
              Search Results
            </h1>
            <p className="text-cyan-700">Results for: <span className="font-semibold">{query}</span></p>
          </div>
          
          {loading ? (
            <div className="flex justify-center py-20" data-testid="search-loading">
              <Loader2 className="w-8 h-8 animate-spin text-cyan-600" />
            </div>
          ) : users.length === 0 ? (
            <div className="text-center py-20" data-testid="no-search-results">
              <Search className="w-16 h-16 mx-auto mb-4 text-cyan-400" />
              <p className="text-xl text-cyan-800">No users found</p>
              <p className="text-cyan-600 mt-2">Try a different search term</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6" data-testid="search-results-grid">
              {users.map((user) => (
                <Card key={user.id} className="backdrop-blur-sm bg-white/80 border-cyan-200 hover:shadow-lg hover:scale-105 transition-all duration-200" data-testid={`search-user-card-${user.id}`}>
                  <CardContent className="pt-6">
                    <div className="flex flex-col items-center text-center">
                      <Avatar className="h-24 w-24 mb-4 ring-4 ring-cyan-200">
                        <AvatarImage src={user.profile_picture} />
                        <AvatarFallback className="bg-cyan-600 text-white text-2xl">
                          {user.name?.charAt(0)?.toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      
                      <h3 className="font-bold text-lg text-cyan-900">
                        {user.name}
                      </h3>
                      
                      {user.username && (
                        <p className="text-sm text-cyan-600">@{user.username}</p>
                      )}
                      
                      <div className="flex items-center gap-2 mt-2 text-sm text-cyan-700">
                        <Badge variant="outline" className="border-cyan-400">{user.age} yrs</Badge>
                        <Badge variant="outline" className="border-cyan-400 capitalize">{user.gender}</Badge>
                      </div>
                      
                      {user.bio && (
                        <p className="text-sm text-cyan-700 mt-3 line-clamp-2">
                          {user.bio}
                        </p>
                      )}
                    </div>
                  </CardContent>
                  
                  <CardFooter className="flex gap-2">
                    <Button
                      onClick={() => navigate(`/user/${user.id}`)}
                      data-testid={`view-search-profile-${user.id}`}
                      variant="outline"
                      className="flex-1 border-cyan-600 text-cyan-600 hover:bg-cyan-50"
                    >
                      View Profile
                    </Button>
                    <Button
                      onClick={() => handleSendRequest(user.id)}
                      data-testid={`send-search-request-${user.id}`}
                      disabled={sendingRequests[user.id]}
                      className="flex-1 bg-cyan-600 hover:bg-cyan-700 text-white"
                    >
                      {sendingRequests[user.id] ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <>
                          <UserPlus className="w-4 h-4 mr-2" />
                          Add
                        </>
                      )}
                    </Button>
                  </CardFooter>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};