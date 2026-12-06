import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ArrowLeft, Search, Users, UserCheck, Download, Clock3 } from "lucide-react";
import AdminPlatform, { exportCsv } from "@/features/platform/AdminPlatform";
import type { Tables } from "@/integrations/supabase/types";
import { loadMemberPhotoObjectUrl } from "@/features/membership/photo-storage";

const AdminDashboard = () => {
  const { user, isAdmin, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [members, setMembers] = useState<Tables<"members">[]>([]);
  const [search, setSearch] = useState("");
  const [approvalFilter, setApprovalFilter] = useState("");
  const [photoUrls, setPhotoUrls] = useState<Record<string, string>>({});
  const [actionMemberId, setActionMemberId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authLoading && (!user || !isAdmin)) {
      navigate("/");
      return;
    }
    if (isAdmin) fetchMembers();
  }, [user, isAdmin, authLoading]);

  const fetchMembers = async () => {
    const { data, error: fetchError } = await supabase.from("members").select("*").order("created_at", { ascending: false });
    if (fetchError) setError("Members could not be loaded. Please try again.");
    setMembers(data || []);
    setLoading(false);
  };

  useEffect(() => {
    let active = true;
    let objectUrls: string[] = [];
    const loadPhotos = async () => {
      const entries = await Promise.all(members.map(async (member) => [
        member.id,
        await loadMemberPhotoObjectUrl(member.photo_url, member.user_id),
      ] as const));
      const next: Record<string, string> = {};
      entries.forEach(([memberId, url]) => { if (url) next[memberId] = url; });
      if (!active) {
        Object.values(next).forEach((url) => URL.revokeObjectURL(url));
        return;
      }
      objectUrls = Object.values(next);
      setPhotoUrls(next);
    };
    void loadPhotos();
    return () => {
      active = false;
      objectUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [members]);

  const updateApproval = async (memberId: string, approvalStatus: "approved" | "rejected") => {
    setActionMemberId(memberId);
    setError("");
    const { error: updateError } = await supabase
      .from("members")
      .update({ approval_status: approvalStatus })
      .eq("id", memberId);
    if (updateError) {
      setError("The membership review could not be saved. Please try again.");
    } else {
      setMembers((current) => current.map((member) => member.id === memberId ? { ...member, approval_status: approvalStatus } : member));
    }
    setActionMemberId(null);
  };

  const filtered = members.filter(
    (m) =>
      m.full_name.toLowerCase().includes(search.toLowerCase()) ||
      m.member_no.toLowerCase().includes(search.toLowerCase()) ||
      m.email.toLowerCase().includes(search.toLowerCase())
  );
  const visibleMembers = filtered.filter((member) => !approvalFilter || member.approval_status === approvalFilter);

  const stats = {
    total: members.length,
    adult: members.filter((m) => m.membership_type === "18+").length,
    junior: members.filter((m) => m.membership_type === "junior").length,
    pending: members.filter((m) => m.approval_status === "pending").length,
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-foreground">Loading...</div>
      </div>
    );
  }

  if (!isAdmin) return null;

  return (
    <div className="min-h-screen bg-background py-8 px-4">
      <div className="max-w-7xl mx-auto">
        <button
          onClick={() => navigate("/")}
          className="flex items-center gap-2 text-muted-foreground hover:text-primary transition-colors mb-6"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Home
        </button>

        <h1 className="font-display text-3xl text-foreground mb-8">Admin Dashboard</h1>

        {/* Stats */}
        {error && <p role="alert" className="mb-5 text-sm text-destructive">{error}</p>}

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 mb-8">
          <Card className="bg-card border-border">
            <CardContent className="flex items-center gap-4 p-6">
              <Users className="h-10 w-10 text-primary" />
              <div>
                <div className="text-2xl font-bold text-foreground">{stats.total}</div>
                <div className="text-sm text-muted-foreground">Total Members</div>
              </div>
            </CardContent>
          </Card>
          <Card className="bg-card border-border">
            <CardContent className="flex items-center gap-4 p-6">
              <UserCheck className="h-10 w-10 text-accent" />
              <div>
                <div className="text-2xl font-bold text-foreground">{stats.adult}</div>
                <div className="text-sm text-muted-foreground">18+ Members</div>
              </div>
            </CardContent>
          </Card>
          <Card className="bg-card border-border">
            <CardContent className="flex items-center gap-4 p-6">
              <UserCheck className="h-10 w-10 text-primary" />
              <div>
                <div className="text-2xl font-bold text-foreground">{stats.junior}</div>
                <div className="text-sm text-muted-foreground">Junior Members</div>
              </div>
            </CardContent>
          </Card>
          <Card className="bg-card border-border">
            <CardContent className="flex items-center gap-4 p-6">
              <Clock3 className="h-10 w-10 text-accent" />
              <div>
                <div className="text-2xl font-bold text-foreground">{stats.pending}</div>
                <div className="text-sm text-muted-foreground">Pending Review</div>
              </div>
            </CardContent>
          </Card>
        </div>

        <Button variant="outline" className="mb-5" onClick={() => exportCsv(filtered, "mabawa-members")}><Download className="mr-2 h-4 w-4" />Export Members</Button>
        {/* Search */}
        <div className="mb-6 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, member number, or email..."
              className="pl-10 bg-card border-border text-foreground"
            />
          </div>
          <select aria-label="Filter by approval status" value={approvalFilter} onChange={(e) => setApprovalFilter(e.target.value)} className="rounded-md border border-input bg-background px-3 py-2 text-sm">
            <option value="">All statuses</option>
            <option value="pending">Pending review</option>
            <option value="approved">Approved</option>
            <option value="rejected">Not approved</option>
          </select>
        </div>

        {/* Members Table */}
        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="text-foreground">Members ({visibleMembers.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="border-border">
                    <TableHead className="text-muted-foreground">Photo</TableHead>
                    <TableHead className="text-muted-foreground">Name</TableHead>
                    <TableHead className="text-muted-foreground">Member No</TableHead>
                    <TableHead className="text-muted-foreground">Type</TableHead>
                    <TableHead className="text-muted-foreground">Phone</TableHead>
                    <TableHead className="text-muted-foreground">Email</TableHead>
                    <TableHead className="text-muted-foreground">Joined</TableHead>
                    <TableHead className="text-muted-foreground">Approval</TableHead>
                    <TableHead className="text-muted-foreground">Review</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visibleMembers.map((m) => (
                    <TableRow key={m.id} className="border-border">
                      <TableCell>
                        {photoUrls[m.id] ? (
                          <img src={photoUrls[m.id]} alt="" className="w-10 h-10 rounded-lg object-cover" />
                        ) : (
                          <div className="w-10 h-10 rounded-lg bg-muted" />
                        )}
                      </TableCell>
                      <TableCell className="text-foreground font-medium">{m.full_name}</TableCell>
                      <TableCell className="text-primary font-mono text-sm">{m.member_no}</TableCell>
                      <TableCell className="text-foreground">{m.membership_type === "18+" ? "18+" : "Junior"}</TableCell>
                      <TableCell className="text-muted-foreground">{m.phone}</TableCell>
                      <TableCell className="text-muted-foreground">{m.email}</TableCell>
                      <TableCell className="text-muted-foreground">{m.date_joined}</TableCell>
                      <TableCell className="capitalize text-foreground">{m.approval_status === "rejected" ? "Not approved" : m.approval_status}</TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-2">
                          {m.approval_status !== "approved" && <Button size="sm" disabled={actionMemberId === m.id} onClick={() => updateApproval(m.id, "approved")}>{actionMemberId === m.id ? "Saving…" : "Approve"}</Button>}
                          {m.approval_status === "pending" && <Button size="sm" variant="outline" disabled={actionMemberId === m.id} onClick={() => updateApproval(m.id, "rejected")}>Not approved</Button>}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                  {visibleMembers.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={9} className="text-center text-muted-foreground py-8">
                        No members found
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
        <AdminPlatform />
      </div>
    </div>
  );
};

export default AdminDashboard;
