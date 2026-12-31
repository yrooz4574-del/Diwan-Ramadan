import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import Home from "@/pages/Home";
import Game from "@/pages/Game";
import Summary from "@/pages/Summary";
import EditQuestions from "@/pages/EditQuestions";
import Leaderboard from "@/pages/Leaderboard";
import AdminLeaderboard from "./pages/AdminLeaderboard";
import Dashboard from "./pages/Dashboard";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/game/:id" component={Game} />
      <Route path="/summary" component={Summary} />
      <Route path="/edit" component={EditQuestions} />
      <Route path="/leaderboard" component={Leaderboard} />
      <Route path="/admin-leaderboard" component={AdminLeaderboard} />
      <Route path="/dashboard">{() => <Dashboard />}</Route>
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Router />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;