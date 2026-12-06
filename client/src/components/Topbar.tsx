import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  CheckCheck,
  Download,
  Moon,
  Sun,
  LogOut,
  Wallet,
  AlertTriangle,
  Repeat,
  Info,
} from 'lucide-react';
import { useAuthStore } from '@/store/auth.store';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { ApiSuccessResponse, NotificationItem } from '@/types/api';

const SUPPORTED_CURRENCIES = ['INR', 'USD', 'EUR', 'GBP'];

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function Topbar() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, displayCurrency, setDisplayCurrency, theme, toggleTheme, logout } = useAuthStore();

  const [notifOpen, setNotifOpen] = useState(false);
  const [installPromptEvent, setInstallPromptEvent] =
    useState<BeforeInstallPromptEvent | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleBeforeInstallPrompt(e: Event) {
      e.preventDefault();
      setInstallPromptEvent(e as BeforeInstallPromptEvent);
    }
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
  }, []);

  async function handleInstallApp() {
    if (!installPromptEvent) return;
    await installPromptEvent.prompt();
    const choice = await installPromptEvent.userChoice;
    if (choice.outcome === 'accepted') {
      setInstallPromptEvent(null);
    }
  }

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const unreadCountQuery = useQuery({
    queryKey: ['notifications-unread-count'],
    queryFn: async () => {
      const { data } = await api.get<ApiSuccessResponse<{ count: number }>>(
        '/notifications/unread-count'
      );
      return data.data.count;
    },
    refetchInterval: 30000,
  });

  const notificationsQuery = useQuery({
    queryKey: ['notifications'],
    enabled: notifOpen,
    queryFn: async () => {
      const { data } = await api.get<ApiSuccessResponse<NotificationItem[]>>('/notifications');
      return data.data;
    },
  });

  const markReadMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.patch(`/notifications/${id}/read`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] });
    },
  });

  const markAllReadMutation = useMutation({
    mutationFn: async () => {
      await api.patch('/notifications/read-all');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] });
    },
  });

  const initials = (user?.name || 'U')
    .split(' ')
    .map((part) => part[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  async function handleLogout() {
    try {
      await api.post('/auth/logout');
    } catch {
      // Clear local session regardless of network outcome
    } finally {
      logout();
      navigate('/login');
    }
  }

  const unreadCount = unreadCountQuery.data ?? 0;
  const notifications = notificationsQuery.data ?? [];

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 px-4 backdrop-blur-md sm:px-6">
      <div className="flex items-center gap-2 lg:hidden">
        <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-600 text-white">
          <Wallet className="h-4 w-4" />
        </div>
        <span className="font-bold text-slate-900 dark:text-slate-100">SmartExpense</span>
      </div>

      <div className="hidden lg:block">
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Welcome back,{' '}
          <span className="font-semibold text-slate-900 dark:text-slate-100">
            {user?.name || 'User'}
          </span>
        </p>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        {installPromptEvent && (
          <Button size="sm" variant="outline" onClick={handleInstallApp} className="hidden sm:inline-flex">
            <Download className="h-3.5 w-3.5" />
            Install App
          </Button>
        )}

        <select
          aria-label="Display Currency"
          value={displayCurrency}
          onChange={(e) => setDisplayCurrency(e.target.value)}
          className="h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
        >
          {SUPPORTED_CURRENCIES.map((code) => (
            <option key={code} value={code}>
              {code}
            </option>
          ))}
        </select>

        {/* Notifications Bell + Dropdown */}
        <div className="relative" ref={dropdownRef}>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setNotifOpen((prev) => !prev)}
            aria-label="Notifications"
            className="relative"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </Button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl z-50 overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-4 py-3">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Notifications
                </p>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={() => markAllReadMutation.mutate()}
                    className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 hover:underline"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    Mark all read
                  </button>
                )}
              </div>

              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                {notificationsQuery.isLoading ? (
                  <p className="p-4 text-center text-xs text-slate-500">Loading...</p>
                ) : notifications.length === 0 ? (
                  <p className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                    You&apos;re all caught up! No notifications yet.
                  </p>
                ) : (
                  notifications.map((item) => {
                    const Icon =
                      item.type === 'BUDGET_ALERT'
                        ? AlertTriangle
                        : item.type === 'RECURRING_CREATED'
                          ? Repeat
                          : Info;

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          if (!item.isRead) markReadMutation.mutate(item.id);
                        }}
                        className={cn(
                          'flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/60',
                          !item.isRead && 'bg-emerald-50/40 dark:bg-emerald-950/20'
                        )}
                      >
                        <Icon
                          className={cn(
                            'mt-0.5 h-4 w-4 shrink-0',
                            item.type === 'BUDGET_ALERT' && 'text-rose-500',
                            item.type === 'RECURRING_CREATED' && 'text-emerald-600',
                            item.type === 'INFO' && 'text-sky-500'
                          )}
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                              {item.title}
                            </p>
                            {!item.isRead && (
                              <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
                            )}
                          </div>
                          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            {item.message}
                          </p>
                          <p className="mt-1 text-[10px] text-slate-400">
                            {formatDate(item.createdAt)}
                          </p>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        <Button
          variant="ghost"
          size="icon"
          onClick={toggleTheme}
          aria-label="Toggle dark mode"
          title="Toggle dark mode"
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </Button>

        <div className="flex items-center gap-2 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 py-1 pl-1 pr-3">
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-600 text-xs font-bold text-white">
            {initials}
          </div>
          <span className="hidden max-w-[120px] truncate text-xs font-medium text-slate-700 dark:text-slate-200 sm:inline">
            {user?.email}
          </span>
        </div>

        <Button
          variant="ghost"
          size="icon"
          onClick={handleLogout}
          aria-label="Logout"
          title="Sign out"
        >
          <LogOut className="h-4 w-4 text-slate-500 hover:text-rose-600" />
        </Button>
      </div>
    </header>
  );
}
