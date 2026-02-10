import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useMutation } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";

const AVATARS = [
  { id: "sub_1", name: "Alpha", color: "bg-blue-500" },
  { id: "sub_2", name: "Beta", color: "bg-red-500" },
  { id: "sub_3", name: "Gamma", color: "bg-green-500" },
  { id: "sub_4", name: "Delta", color: "bg-yellow-500" },
  { id: "sub_5", name: "Epsilon", color: "bg-purple-500" },
  { id: "sub_6", name: "Zeta", color: "bg-orange-500" },
];

export function AvatarSelector() {
  const { user } = useAuth();
  const { toast } = useToast();

  const mutation = useMutation({
    mutationFn: async (avatarId: string) => {
      const res = await apiRequest("POST", "/api/user/avatar", { avatarId });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
      toast({
        title: "Avatar updated",
        description: "Your submarine crew has a new look!",
      });
    },
  });

  return (
    <Card className="bg-card/50 backdrop-blur-md border-white/10">
      <CardHeader>
        <CardTitle className="text-sm font-display uppercase tracking-widest text-muted-foreground">Select Avatar</CardTitle>
      </CardHeader>
      <CardContent className="grid grid-cols-3 gap-3">
        {AVATARS.map((avatar) => (
          <Button
            key={avatar.id}
            variant="outline"
            className={`h-16 flex flex-col items-center justify-center gap-1 border-white/5 transition-all ${
              user?.avatarId === avatar.id ? "ring-2 ring-primary bg-primary/10 border-primary/20" : "hover:bg-white/5"
            }`}
            onClick={() => mutation.mutate(avatar.id)}
            disabled={mutation.isPending}
          >
            <div className={`w-8 h-8 rounded-full ${avatar.color} shadow-lg shadow-black/20`} />
            <span className="text-[10px] uppercase font-bold tracking-tighter">{avatar.name}</span>
          </Button>
        ))}
      </CardContent>
    </Card>
  );
}
