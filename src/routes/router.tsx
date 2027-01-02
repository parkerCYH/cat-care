import { createBrowserRouter, Navigate, type RouteObject } from 'react-router-dom';
import { GUEST_BASE_PATH, isGuestMode } from '@/lib/guestMode';
import { AppLayout } from '@/components/layout/AppLayout';
import { GuestBloodworkPhoto } from '@/components/GuestOnly';
import { ProtectedRoute } from './ProtectedRoute';
import { Home } from '@/pages/Home';
import { FeedingNew } from '@/pages/FeedingNew';
import { FeedingDetail } from '@/pages/feeding/FeedingDetail';
import { FeedingEdit } from '@/pages/feeding/FeedingEdit';
import { BowelNew } from '@/pages/BowelNew';
import { WeightNew } from '@/pages/WeightNew';
import { VisitNew } from '@/pages/visit/VisitNew';
import { VisitEdit } from '@/pages/visit/VisitEdit';
import { VisitDetail } from '@/pages/visit/VisitDetail';
import { FluidInjectionNew } from '@/pages/FluidInjectionNew';
import { BloodworkNew } from '@/pages/BloodworkNew';
import { Login } from '@/pages/Login';
import { Privacy } from '@/pages/Privacy';
import { AuthCallback } from '@/pages/AuthCallback';
import { History } from '@/pages/History';
import { RecordTypePage } from '@/pages/RecordTypePage';
import { NotFound } from '@/pages/NotFound';
import { VisitSummary } from '@/pages/summary/VisitSummary';
import { BowelDetail } from '@/pages/bowel/BowelDetail';
import { BowelEdit } from '@/pages/bowel/BowelEdit';
import { WeightDetailPage } from '@/pages/weight/WeightDetailPage';
import { WeightEditPage } from '@/pages/weight/WeightEditPage';
import { FluidInjectionDetail } from '@/pages/fluidInjection/FluidInjectionDetail';
import { FluidInjectionEdit } from '@/pages/fluidInjection/FluidInjectionEdit';
import { VomitNew } from '@/pages/VomitNew';
import { VomitDetail } from '@/pages/vomit/VomitDetail';
import { VomitEdit } from '@/pages/vomit/VomitEdit';
import { BloodworkDetail } from '@/pages/bloodwork/BloodworkDetail';
import { BloodworkEdit } from '@/pages/bloodwork/BloodworkEdit';
import { BloodworkPhoto } from '@/pages/bloodwork/BloodworkPhoto';
import { HealthChecks } from '@/pages/health/HealthChecks';
import { BloodworkHealthAdvice } from '@/pages/bloodwork/BloodworkHealthAdvice';
import { ChatList } from '@/pages/chat/ChatList';
import { ChatConversation } from '@/pages/chat/ChatConversation';
import { CatsList } from '@/pages/cats/CatsList';
import { CatDetail } from '@/pages/cats/CatDetail';
import { CatNew } from '@/pages/cats/CatNew';
import { CatEdit } from '@/pages/cats/CatEdit';
import { InvitePlayer } from '@/pages/cats/InvitePlayer';
import { TransferChipPlayer } from '@/pages/cats/TransferChipPlayer';
import { TIMELINE_TYPES } from '@/lib/timeline';

/**
 * Route shell for phase 0. Phase-1 feature agents (issues #6-#9) add their own routes
 * as siblings of Home under the AppLayout element — see docs/agents/init-frontend.md.
 * Convention (issue #4): any screen with an input field is its own route here; a pure
 * yes/no confirmation is a <ConfirmDialog> (src/components/ConfirmDialog.tsx), never a
 * route. Final route table lands in issue #10 during the phase-2 integration pass.
 */
const routes: RouteObject[] = [
  {
    path: '/login',
    element: <Login />,
  },
  {
    path: '/privacy',
    element: <Privacy />,
  },
  {
    path: '/login/callback',
    element: <AuthCallback />,
  },
  {
    element: (
      <ProtectedRoute>
        <AppLayout />
      </ProtectedRoute>
    ),
    children: [
      {
        path: '/',
        element: <Home />,
      },
      {
        path: '/history',
        element: <History />,
      },
      {
        path: '/summary',
        element: <VisitSummary />,
      },
      {
        path: '/bowel/new',
        element: <BowelNew />,
      },
      {
        path: '/feeding/new',
        element: <FeedingNew />,
      },
      {
        path: '/feeding/:id',
        element: <FeedingDetail />,
      },
      {
        path: '/feeding/:id/edit',
        element: <FeedingEdit />,
      },
      {
        path: '/visit/new',
        element: <VisitNew />,
      },
      {
        path: '/visit/:id',
        element: <VisitDetail />,
      },
      {
        path: '/visit/:id/edit',
        element: <VisitEdit />,
      },
      {
        path: '/weight/new',
        element: <WeightNew />,
      },
      {
        path: TIMELINE_TYPES.feeding.path,
        element: <RecordTypePage key="feeding" type="feeding" />,
      },
      {
        path: TIMELINE_TYPES.vomit.path,
        element: <RecordTypePage key="vomit" type="vomit" />,
      },
      {
        path: TIMELINE_TYPES.fluid.path,
        element: <RecordTypePage key="fluid" type="fluid" />,
      },
      {
        path: '/vomit/new',
        element: <VomitNew />,
      },
      {
        path: '/vomit/:id',
        element: <VomitDetail />,
      },
      {
        path: '/vomit/:id/edit',
        element: <VomitEdit />,
      },
      {
        path: '/fluid-injection/new',
        element: <FluidInjectionNew />,
      },
      // 票 19 — 手動填寫驗血紀錄(比照原型 VariantA 的手動填寫分支)
      {
        path: '/bloodwork/new',
        element: <BloodworkNew />,
      },
      // 票 21 — 拍照辨識驗血紀錄(比照原型 VariantA 的拍照辨識分支)
      {
        path: '/bloodwork/photo',
        element: isGuestMode ? <GuestBloodworkPhoto /> : <BloodworkPhoto />,
      },
      // Issue #7 (排便歷史規格): calendar is the default view, table is the filterable
      // list view; both are top-level siblings, detail/edit are reached from within.
      {
        path: '/bowel/calendar',
        element: <Navigate to="/history?view=calendar&type=bowel" replace />,
      },
      {
        path: '/bowel/table',
        element: <Navigate to="/history?type=bowel" replace />,
      },
      {
        path: '/bowel/:id',
        element: <BowelDetail />,
      },
      {
        path: '/bowel/:id/edit',
        element: <BowelEdit />,
      },
      // issue #8 — weight history (chart is the default entry point, table is secondary)
      {
        path: '/weight/chart',
        element: <Navigate to="/history?view=chart&type=weight" replace />,
      },
      {
        path: '/weight/table',
        element: <Navigate to="/history?type=weight" replace />,
      },
      {
        path: '/weight/:id',
        element: <WeightDetailPage />,
      },
      {
        path: '/weight/:id/edit',
        element: <WeightEditPage />,
      },
      {
        path: '/fluid-injection/table',
        element: <Navigate to="/history?type=fluid" replace />,
      },
      {
        path: '/fluid-injection/:id',
        element: <FluidInjectionDetail />,
      },
      {
        path: '/fluid-injection/:id/edit',
        element: <FluidInjectionEdit />,
      },
      {
        path: '/bloodwork/:id',
        element: <BloodworkDetail />,
      },
      {
        path: '/bloodwork/:id/edit',
        element: <BloodworkEdit />,
      },
      {
        path: '/health-checks',
        element: <HealthChecks />,
      },
      {
        path: '/bloodwork/table',
        element: <Navigate to="/health-checks" replace />,
      },
      {
        path: '/bloodwork/health-advice',
        element: <BloodworkHealthAdvice />,
      },
      // 票 25 — 聊天(票 16 定案變體 C:扁平列表＋建立時選貓＋沉浸式串流)
      {
        path: '/chat',
        element: <ChatList />,
      },
      {
        path: '/chat/:catId/:id',
        element: <ChatConversation />,
      },
      // issue #9 — cat management (list/detail/create/edit + player invite/leave/chip-
      // custodian transfer). See docs/agents/init-frontend.md for the multi-agent build
      // note: conflicts with sibling agents editing this same children array in their
      // own worktrees are expected and reconciled by the phase-2 integration pass.
      {
        path: '/cats',
        element: <CatsList />,
      },
      {
        path: '/cats/new',
        element: <CatNew />,
      },
      {
        path: '/cats/:id',
        element: <CatDetail />,
      },
      {
        path: '/cats/:id/edit',
        element: <CatEdit />,
      },
      {
        path: '/cats/:id/invite',
        element: <InvitePlayer />,
      },
      {
        path: '/cats/:id/transfer-chip',
        element: <TransferChipPlayer />,
      },
    ],
  },
  {
    path: '*',
    element: <NotFound />,
  },
];

export const router = createBrowserRouter(routes, {
  basename: isGuestMode ? GUEST_BASE_PATH : '/',
});
