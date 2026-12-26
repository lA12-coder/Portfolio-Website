import React, { useEffect, useState } from 'react';
import { useAuth } from '@/_core/hooks/useAuth';
import { trpc } from '@/lib/trpc';
import { getNeonAuthAccessToken, neonAuthClient, neonAuthConfigured } from '@/lib/neonAuth';
import { useLocation } from 'wouter';
import { Database, FileText, LayoutDashboard, Loader2, LogIn, LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import ContactSubmissionsTab from '@/components/admin/ContactSubmissionsTab';
import TestimonialsTab from '@/components/admin/TestimonialsTab';
import ChatLogsTab from '@/components/admin/ChatLogsTab';
import RagKnowledgeBaseTab from '@/components/admin/RagKnowledgeBaseTab';
import ContentManagementTab from '@/components/admin/ContentManagementTab';
import BlogManagementTab from '@/components/admin/BlogManagementTab';
import ThemeToggle from '@/components/ThemeToggle';

export default function AdminDashboard() {
  const { user, loading, isAuthenticated, logout, refresh } = useAuth();
  const [, navigate] = useLocation();
  const [activeTab, setActiveTab] = useState('submissions');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [googlePending, setGooglePending] = useState(false);
  const loginMutation = trpc.auth.login.useMutation({
    onSuccess: async () => {
      setPassword('');
      setLoginError('');
      await refresh();
    },
    onError: (error) => {
      setLoginError(error.message || 'Invalid username or password.');
    },
  });
  const neonLoginMutation = trpc.auth.neonLogin.useMutation({
    onSuccess: async () => {
      setLoginError('');
      await refresh();
    },
    onError: async (error) => {
      setLoginError(error.message || 'Google sign-in failed.');
      await neonAuthClient?.signOut();
    },
  });

  useEffect(() => {
    if (loading || isAuthenticated || !neonAuthClient) return;

    let cancelled = false;

    const completeGoogleSignIn = async () => {
      const token = await getNeonAuthAccessToken();
      if (!token || cancelled) return;

      setGooglePending(true);
      try {
        await neonLoginMutation.mutateAsync({ token });
      } finally {
        if (!cancelled) setGooglePending(false);
      }
    };

    void completeGoogleSignIn();

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, loading, neonLoginMutation]);

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-8 h-8 animate-spin text-accent" />
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-4">
        <form
          className="w-full max-w-md space-y-6 rounded-2xl border border-foreground/10 bg-background/80 p-6 shadow-xl shadow-black/5"
          onSubmit={(event) => {
            event.preventDefault();
            setLoginError('');
            loginMutation.mutate({ username, password });
          }}
        >
          <div className="space-y-2 text-center">
            <h1 className="text-3xl font-bold text-foreground">Admin Sign In</h1>
            <p className="text-muted-foreground">
              Sign in with the admin username and password, or continue with Google.
            </p>
          </div>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="admin-username">Username</Label>
              <Input
                id="admin-username"
                name="username"
                autoComplete="username"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="admin-password">Password</Label>
              <Input
                id="admin-password"
                name="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </div>
            {loginError && (
              <p className="text-sm text-destructive" role="alert">
                {loginError}
              </p>
            )}
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button
              type="submit"
              disabled={loginMutation.isPending}
              className="bg-accent hover:bg-accent/90 text-accent-foreground sm:flex-1"
            >
              {loginMutation.isPending ? (
                <Loader2 size={18} className="mr-2 animate-spin" />
              ) : (
                <LogIn size={18} className="mr-2" />
              )}
              Sign in
            </Button>
            <Button
              type="button"
              onClick={() => navigate('/')}
              variant="outline"
              className="border-white/20 sm:flex-1"
            >
              Return to Home
            </Button>
          </div>
          <Button
            type="button"
            variant="outline"
            className="w-full border-white/20"
            disabled={!neonAuthConfigured() || googlePending || neonLoginMutation.isPending}
            onClick={async () => {
              if (!neonAuthClient) {
                setLoginError('Neon Auth is not configured.');
                return;
              }
              setLoginError('');
              setGooglePending(true);
              try {
                const result = await neonAuthClient.signIn.social({
                  provider: 'google',
                  callbackURL: `${window.location.origin}/admin`,
                });
                if (result.error) {
                  setGooglePending(false);
                  setLoginError(result.error.message || 'Google sign-in failed.');
                }
              } catch (error) {
                setGooglePending(false);
                setLoginError(error instanceof Error ? error.message : 'Google sign-in failed.');
              }
            }}
          >
            {googlePending || neonLoginMutation.isPending ? (
              <Loader2 size={18} className="mr-2 animate-spin" />
            ) : null}
            Continue with Google
          </Button>
        </form>
      </div>
    );
  }

  if (user?.role !== 'admin') {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-4">
        <div className="text-center space-y-6 max-w-md">
          <div>
            <h1 className="text-3xl font-bold text-foreground mb-2">Access Denied</h1>
            <p className="text-muted-foreground">
              You do not have permission to access this page. Only administrators can view the admin dashboard.
            </p>
          </div>
          <Button
            onClick={() => navigate('/')}
            className="bg-accent hover:bg-accent/90 text-accent-foreground"
          >
            Return to Home
          </Button>
        </div>
      </div>
    );
  }

  const handleLogout = async () => {
    await neonAuthClient?.signOut();
    await logout();
    navigate('/');
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-white/10 bg-white/5 backdrop-blur">
        <div className="max-w-7xl mx-auto px-6 py-6 flex justify-between items-center">
          <div className="flex items-center gap-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-accent/30 bg-accent/15 text-accent">
              <LayoutDashboard size={22} />
            </div>
            <div>
              <h1 className="text-3xl font-bold">Admin Dashboard</h1>
              <p className="text-sm text-muted-foreground mt-1">
                Welcome, {user?.name || 'Administrator'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <Button
              onClick={handleLogout}
              variant="outline"
              className="border-white/20 hover:bg-white/5"
            >
              <LogOut size={18} className="mr-2" />
              Logout
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-6 py-12">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid h-auto w-full grid-cols-2 gap-1 border border-white/10 bg-white/5 p-1 md:grid-cols-6 mb-8">
            <TabsTrigger value="submissions">Contact Submissions</TabsTrigger>
            <TabsTrigger value="testimonials">Testimonials</TabsTrigger>
            <TabsTrigger value="chatlogs">Chat Logs</TabsTrigger>
            <TabsTrigger value="ragbase">RAG Knowledge Base</TabsTrigger>
            <TabsTrigger value="content">
              <Database size={15} className="mr-1" />
              Content
            </TabsTrigger>
            <TabsTrigger value="blog">
              <FileText size={15} className="mr-1" />
              Blog
            </TabsTrigger>
          </TabsList>

          <TabsContent value="submissions" className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold mb-2">Contact Form Submissions</h2>
              <p className="text-muted-foreground">
                View and manage all contact form submissions from visitors.
              </p>
            </div>
            <ContactSubmissionsTab />
          </TabsContent>

          <TabsContent value="testimonials" className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold mb-2">Testimonials & Feedback</h2>
              <p className="text-muted-foreground">
                Review and approve pending testimonials before they appear on the portfolio.
              </p>
            </div>
            <TestimonialsTab />
          </TabsContent>

          <TabsContent value="chatlogs" className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold mb-2">Chat Logs</h2>
              <p className="text-muted-foreground">
                View all RAG chat assistant interactions and visitor questions.
              </p>
            </div>
            <ChatLogsTab />
          </TabsContent>

          <TabsContent value="ragbase" className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold mb-2">RAG Knowledge Base</h2>
              <p className="text-muted-foreground">
                Upload and manage resume content chunks for the RAG system.
              </p>
            </div>
            <RagKnowledgeBaseTab />
          </TabsContent>

          <TabsContent value="content" className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold mb-2">Portfolio Content</h2>
              <p className="text-muted-foreground">
                Create, update, and remove projects, testimonials, and skills shown across the portfolio.
              </p>
            </div>
            <ContentManagementTab />
          </TabsContent>

          <TabsContent value="blog" className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold mb-2">Technical Blog</h2>
              <p className="text-muted-foreground">
                Write MDX-style posts, manage drafts, and publish articles shown on the portfolio.
              </p>
            </div>
            <BlogManagementTab />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
