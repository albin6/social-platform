import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { useSocket } from '@/context/SocketContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Bell, Search, User, LogOut, MessageSquare, Video, Users } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import axios from 'axios';

const API_URL = process.env.REACT_APP_BACKEND_URL + '/api';

export const Navbar = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { socket } = useSocket();
  const [searchQuery, setSearchQuery] = useState('');
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    fetchNotifications();
  }, []);

  useEffect(() => {
    if (socket) {
      socket.on('new_notification', (notification) => {
        setNotifications(prev => [notification, ...prev]);
        setUnreadCount(prev => prev + 1);
        // Play notification sound
        const audio = new Audio('/notification.mp3');
        audio.play().catch(() => {});
      });
    }
  }, [socket]);

  const fetchNotifications = async () => {
    try {
      const response = await axios.get(`${API_URL}/notifications?limit=10`);
      setNotifications(response.data.notifications);
      setUnreadCount(response.data.notifications.filter(n => !n.is_seen).length);
    } catch (error) {
      console.error('Error fetching notifications:', error);
    }
  };

  const markAllAsSeen = async () => {
    try {
      await axios.put(`${API_URL}/notifications/mark-all-seen`);
      setUnreadCount(0);
      setNotifications(prev => prev.map(n => ({ ...n, is_seen: true })));
    } catch (error) {
      console.error('Error marking notifications as seen:', error);
    }
  };

  const handleSearch = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/search?q=${encodeURIComponent(searchQuery)}`);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 backdrop-blur-xl bg-white/80 border-b border-cyan-200 shadow-sm" data-testid="main-navbar">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <div className="flex items-center gap-8">
            <button 
              onClick={() => navigate('/dashboard')}
              data-testid="logo-button"
              className="text-2xl font-bold" 
              style={{ fontFamily: 'Space Grotesk, sans-serif', color: '#006064' }}
            >
              VideoConnect
            </button>
            
            {/* Navigation Links */}
            <div className="hidden md:flex items-center gap-4">
              <Button 
                variant="ghost" 
                onClick={() => navigate('/dashboard')}
                data-testid="nav-dashboard-link"
                className="text-cyan-700 hover:text-cyan-900 hover:bg-cyan-50"
              >
                <Users className="w-4 h-4 mr-2" />
                Discover
              </Button>
              <Button 
                variant="ghost" 
                onClick={() => navigate('/friends')}
                data-testid="nav-friends-link"
                className="text-cyan-700 hover:text-cyan-900 hover:bg-cyan-50"
              >
                <Users className="w-4 h-4 mr-2" />
                Friends
              </Button>
              <Button 
                variant="ghost" 
                onClick={() => navigate('/messages')}
                data-testid="nav-messages-link"
                className="text-cyan-700 hover:text-cyan-900 hover:bg-cyan-50"
              >
                <MessageSquare className="w-4 h-4 mr-2" />
                Messages
              </Button>
              <Button 
                variant="ghost" 
                onClick={() => navigate('/calls')}
                data-testid="nav-calls-link"
                className="text-cyan-700 hover:text-cyan-900 hover:bg-cyan-50"
              >
                <Video className="w-4 h-4 mr-2" />
                Calls
              </Button>
            </div>
          </div>
          
          {/* Search Bar */}
          <form onSubmit={handleSearch} className="flex-1 max-w-md mx-4" data-testid="global-search-form">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-cyan-600" />
              <Input
                type="text"
                data-testid="global-search-input"
                placeholder="Search users..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 bg-white/50 border-cyan-300 focus:border-cyan-500"
              />
            </div>
          </form>
          
          {/* Right Section */}
          <div className="flex items-center gap-4">
            {/* Notifications */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" data-testid="notifications-button" className="relative">
                  <Bell className="w-5 h-5 text-cyan-700" />
                  {unreadCount > 0 && (
                    <Badge 
                      data-testid="notification-badge"
                      className="absolute -top-1 -right-1 h-5 w-5 flex items-center justify-center p-0 bg-red-500 text-white text-xs"
                    >
                      {unreadCount}
                    </Badge>
                  )}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-80" data-testid="notifications-dropdown">
                <div className="p-2 border-b flex justify-between items-center">
                  <span className="font-semibold">Notifications</span>
                  {unreadCount > 0 && (
                    <Button size="sm" variant="ghost" onClick={markAllAsSeen} data-testid="mark-all-seen-button">
                      Mark all as seen
                    </Button>
                  )}
                </div>
                <div className="max-h-96 overflow-y-auto">
                  {notifications.length === 0 ? (
                    <div className="p-4 text-center text-gray-500" data-testid="no-notifications">No notifications</div>
                  ) : (
                    notifications.map((notif) => (
                      <DropdownMenuItem key={notif.id} className={!notif.is_seen ? 'bg-cyan-50' : ''} data-testid={`notification-${notif.id}`}>
                        <div className="flex-1">
                          <p className="text-sm">{notif.content}</p>
                          <p className="text-xs text-gray-500 mt-1">
                            {new Date(notif.created_at).toLocaleString()}
                          </p>
                        </div>
                      </DropdownMenuItem>
                    ))
                  )}
                </div>
              </DropdownMenuContent>
            </DropdownMenu>
            
            {/* User Menu */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="flex items-center gap-2" data-testid="user-menu-button">
                  <Avatar className="h-8 w-8">
                    <AvatarImage src={user?.profile_picture} />
                    <AvatarFallback className="bg-cyan-600 text-white">
                      {user?.name?.charAt(0)?.toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <span className="hidden md:block text-sm font-medium text-cyan-900">{user?.username || user?.name}</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" data-testid="user-menu-dropdown">
                <DropdownMenuItem onClick={() => navigate('/profile')} data-testid="profile-menu-item">
                  <User className="w-4 h-4 mr-2" />
                  Profile
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleLogout} data-testid="logout-menu-item">
                  <LogOut className="w-4 h-4 mr-2" />
                  Logout
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>
    </nav>
  );
};