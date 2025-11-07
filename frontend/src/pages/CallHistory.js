import React, { useState, useEffect } from 'react';
import { Navbar } from '@/components/Navbar';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Video, PhoneIncoming, PhoneOutgoing, PhoneMissed, PhoneOff, Loader2 } from 'lucide-react';
import axios from 'axios';
import { toast } from 'sonner';
import { useAuth } from '@/context/AuthContext';

const API_URL = process.env.REACT_APP_BACKEND_URL + '/api';

export const CallHistory = () => {
  const { user } = useAuth();
  const [calls, setCalls] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);

  useEffect(() => {
    fetchCallHistory();
  }, []);

  const fetchCallHistory = async (pageNum = 1) => {
    setLoading(true);
    try {
      const response = await axios.get(`${API_URL}/calls/history`, {
        params: { page: pageNum, limit: 20 }
      });
      
      if (pageNum === 1) {
        setCalls(response.data.calls);
      } else {
        setCalls(prev => [...prev, ...response.data.calls]);
      }
      
      setHasMore(response.data.has_more);
      setPage(pageNum);
    } catch (error) {
      toast.error('Failed to fetch call history');
    } finally {
      setLoading(false);
    }
  };

  const getCallIcon = (call) => {
    if (call.status === 'missed') {
      return <PhoneMissed className="w-5 h-5 text-red-500" />;
    } else if (call.status === 'rejected') {
      return <PhoneOff className="w-5 h-5 text-red-500" />;
    } else if (call.caller_id === user?.id) {
      return <PhoneOutgoing className="w-5 h-5 text-green-500" />;
    } else {
      return <PhoneIncoming className="w-5 h-5 text-cyan-600" />;
    }
  };

  const getCallStatus = (call) => {
    if (call.status === 'answered' && call.duration) {
      const minutes = Math.floor(call.duration / 60);
      const seconds = call.duration % 60;
      return `${minutes}:${seconds.toString().padStart(2, '0')}`;
    }
    return call.status.charAt(0).toUpperCase() + call.status.slice(1);
  };

  const loadMore = () => {
    if (!loading && hasMore) {
      fetchCallHistory(page + 1);
    }
  };

  return (
    <div className="min-h-screen" style={{ background: 'linear-gradient(135deg, #e0f7fa 0%, #b2ebf2 50%, #80deea 100%)' }}>
      <Navbar />
      
      <div className="pt-20 px-4 sm:px-6 lg:px-8 pb-10">
        <div className="max-w-4xl mx-auto">
          <div className="mb-8">
            <h1 className="text-4xl font-bold mb-2" style={{ fontFamily: 'Space Grotesk, sans-serif', color: '#006064' }} data-testid="call-history-title">
              Call History
            </h1>
            <p className="text-cyan-700">View your recent calls</p>
          </div>
          
          {loading && page === 1 ? (
            <div className="flex justify-center py-20" data-testid="call-history-loading">
              <Loader2 className="w-8 h-8 animate-spin text-cyan-600" />
            </div>
          ) : calls.length === 0 ? (
            <div className="text-center py-20" data-testid="no-call-history">
              <Video className="w-16 h-16 mx-auto mb-4 text-cyan-400" />
              <p className="text-xl text-cyan-800">No call history</p>
              <p className="text-cyan-600 mt-2">Your call history will appear here</p>
            </div>
          ) : (
            <>
              <div className="space-y-3" data-testid="call-history-list">
                {calls.map((call) => (
                  <Card key={call.id} className="backdrop-blur-sm bg-white/80 border-cyan-200" data-testid={`call-record-${call.id}`}>
                    <CardContent className="pt-6">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                          {getCallIcon(call)}
                          
                          <Avatar className="h-12 w-12 ring-2 ring-cyan-200">
                            <AvatarImage src={call.other_user?.profile_picture} />
                            <AvatarFallback className="bg-cyan-600 text-white">
                              {call.other_user?.name?.charAt(0)?.toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          
                          <div>
                            <h3 className="font-bold text-cyan-900" data-testid={`call-user-name-${call.id}`}>
                              {call.other_user?.name}
                            </h3>
                            <p className="text-sm text-cyan-600">
                              {call.caller_id === user?.id ? 'Outgoing' : 'Incoming'}
                            </p>
                          </div>
                        </div>
                        
                        <div className="text-right">
                          <Badge
                            variant={call.status === 'answered' ? 'default' : 'destructive'}
                            className={call.status === 'answered' ? 'bg-green-500' : ''}
                            data-testid={`call-status-${call.id}`}
                          >
                            {getCallStatus(call)}
                          </Badge>
                          <p className="text-xs text-cyan-600 mt-1">
                            {new Date(call.started_at).toLocaleString()}
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
              
              {hasMore && (
                <div className="flex justify-center mt-8">
                  <Button
                    onClick={loadMore}
                    data-testid="load-more-calls-button"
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