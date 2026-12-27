"use client";

import { useState, useEffect } from "react";
import { useSession, signIn, signOut } from "next-auth/react";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AlertCircle, CheckCircle2, ShieldAlert, ShieldCheck } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export default function ConnectAWS() {
  const { data: session, status } = useSession();
  const [roleArn, setRoleArn] = useState("");
  const [accountId, setAccountId] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [connection, setConnection] = useState<any>(null);

  useEffect(() => {
    if (status === "authenticated") {
      fetch("/api/aws/connect")
        .then((res) => res.json())
        .then((data) => {
          if (data.connection) {
            setConnection(data.connection);
            if (data.connection.roleArn) setRoleArn(data.connection.roleArn);
            if (data.connection.accountId) setAccountId(data.connection.accountId);
          }
        });
    }
  }, [status]);

  if (status === "loading") return <div className="p-8">Loading...</div>;

  if (status === "unauthenticated") {
    return (
      <div className="flex items-center justify-center min-h-screen bg-muted/40 p-4">
        <Card className="max-w-md w-full">
          <CardHeader>
            <CardTitle>Sign In Required</CardTitle>
            <CardDescription>You must be signed in to connect an AWS account.</CardDescription>
          </CardHeader>
          <CardFooter>
            <Button className="w-full" onClick={() => signIn("credentials", { callbackUrl: "/connect" })}>
              Sign In
            </Button>
          </CardFooter>
        </Card>
      </div>
    );
  }

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/aws/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roleArn, accountId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to connect");
      setConnection(data.connection);
      if (data.connection.status === "CONNECTED") {
        window.location.href = "/";
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDisconnect = async () => {
    setLoading(true);
    try {
      await fetch("/api/aws/disconnect", { method: "POST" });
      setConnection(null);
      setRoleArn("");
      setAccountId("");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const isConnected = connection?.status === "CONNECTED";

  return (
    <div className="container max-w-4xl py-10 mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{isConnected ? "Manage AWS Connection" : "Connect AWS Account"}</h1>
          <p className="text-muted-foreground mt-2">
            Securely connect your AWS environment to analyze costs.
          </p>
        </div>
        <Button variant="outline" onClick={() => signOut({ callbackUrl: "/" })}>Sign Out</Button>
      </div>

      <div className="grid gap-6 md:grid-cols-[1fr_300px]">
        <div className="space-y-6">
          <Card className="border-emerald-500/50 shadow-sm overflow-hidden">
            <div className="bg-emerald-500/10 px-6 py-4 flex items-start gap-4 border-b border-emerald-500/20">
              <ShieldCheck className="w-6 h-6 text-emerald-500 mt-1 flex-shrink-0" />
              <div>
                <h3 className="font-semibold text-emerald-700 dark:text-emerald-400">READ-ONLY ACCESS</h3>
                <p className="text-sm text-emerald-600 dark:text-emerald-300 mt-1">
                  CloudCost uses read-only AWS permissions to analyze your infrastructure and identify potential cost savings.
                  <strong> CloudCost cannot delete, stop, terminate, modify, or release your AWS resources.</strong>
                </p>
              </div>
            </div>
          </Card>

          <Card>
            <form onSubmit={handleConnect}>
              <CardHeader>
                <CardTitle>{isConnected ? "🟢 AWS Account Connected" : "Connection Settings"}</CardTitle>
                <CardDescription>
                  Create an IAM Role in your AWS account with the <code>ReadOnlyAccess</code> policy (or equivalent custom policy).
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {error && (
                  <Alert variant="destructive">
                    <AlertCircle className="h-4 w-4" />
                    <AlertTitle>Connection Failed</AlertTitle>
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                )}
                
                {isConnected && (
                  <Alert className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20">
                    <CheckCircle2 className="h-4 w-4" />
                    <AlertTitle>Connected Successfully</AlertTitle>
                    <AlertDescription>Your AWS account is now securely connected using read-only access.</AlertDescription>
                  </Alert>
                )}

                <div className="space-y-2">
                  <Label htmlFor="accountId">AWS Account ID</Label>
                  <Input 
                    id="accountId" 
                    placeholder="123456789012" 
                    value={accountId} 
                    onChange={(e) => setAccountId(e.target.value)} 
                    disabled={isConnected || loading}
                    required
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="roleArn">IAM Role ARN</Label>
                  <Input 
                    id="roleArn" 
                    placeholder="arn:aws:iam::123456789012:role/CloudCostReadOnlyRole" 
                    value={roleArn} 
                    onChange={(e) => setRoleArn(e.target.value)} 
                    disabled={isConnected || loading}
                    required
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    The role must trust the CloudCost backend identity to assume it.
                  </p>
                </div>

                {connection?.externalId && (
                  <div className="space-y-2 pt-4">
                    <Label>Required External ID (Important for Security)</Label>
                    <div className="flex gap-2">
                      <Input value={connection.externalId} readOnly className="font-mono text-sm bg-muted" />
                    </div>
                    <p className="text-xs text-muted-foreground">
                      You MUST configure this External ID in your AWS Role's trust policy. This prevents Confused Deputy attacks.
                    </p>
                  </div>
                )}

              </CardContent>
              <CardFooter className="flex justify-between">
                {isConnected ? (
                  <Button type="button" variant="destructive" onClick={handleDisconnect} disabled={loading}>
                    Disconnect AWS Account
                  </Button>
                ) : (
                  <Button type="submit" disabled={loading}>
                    {loading ? "Verifying..." : "Connect AWS Account"}
                  </Button>
                )}
                {isConnected && (
                   <Button type="button" variant="outline" onClick={() => window.location.href = "/"}>
                     Go to Dashboard
                   </Button>
                )}
              </CardFooter>
            </form>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Required Permissions</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 text-sm">
                <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-500"/> EC2 resource metadata</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-500"/> EBS volume metadata</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-500"/> Public IPv4 metadata</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-500"/> CloudWatch utilization</li>
              </ul>
              
              <div className="mt-6 border-t pt-4">
                <h4 className="font-medium text-sm flex items-center gap-2 mb-2">
                  <ShieldAlert className="w-4 h-4 text-red-500"/> Explicitly Prohibited
                </h4>
                <p className="text-xs text-muted-foreground">
                  Our architecture technically prevents CloudCost from executing any AWS mutation APIs (Create, Delete, Update, Modify, Stop, Terminate).
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
