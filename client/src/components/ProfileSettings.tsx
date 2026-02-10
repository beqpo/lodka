import { useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useMutation } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { User } from "lucide-react";

export function ProfileSettings() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [imageUrl, setImageUrl] = useState(user?.profileImageUrl || "");

  const mutation = useMutation({
    mutationFn: async (url: string) => {
      const res = await apiRequest("POST", "/api/user/profile-image", { profileImageUrl: url });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
      toast({
        title: "Profile updated",
        description: "Your profile picture has been updated.",
      });
    },
    onError: (error: Error) => {
      toast({
        variant: "destructive",
        title: "Error",
        description: error.message,
      });
    }
  });

  return (
    <Card className="bg-card/50 backdrop-blur-md border-white/10">
      <CardHeader>
        <CardTitle className="text-sm font-display uppercase tracking-widest text-muted-foreground flex items-center gap-2">
          <User className="w-4 h-4" /> Profile Settings
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <label className="text-xs font-bold text-muted-foreground uppercase">Profile Image URL</label>
          <div className="flex gap-2">
            <Input 
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="https://example.com/image.png"
              className="bg-background/50 border-white/10"
            />
            <Button 
              onClick={() => mutation.mutate(imageUrl)}
              disabled={mutation.isPending}
              className="font-bold"
            >
              UPDATE
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
