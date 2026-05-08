"use client";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useDisconnectConnectionUx } from "@/hooks/ux/connections/useDisconnectConnectionUx";

interface DisconnectConfirmModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Platform slug — e.g. "stripe", "hubspot", "gmail". */
  platform: string;
  /** Pretty label for the confirmation copy. */
  displayName: string;
}

/**
 * Destructive confirmation for disconnecting a platform.
 *
 * Disconnecting hits two surfaces:
 *   1. One vault — the stored credential is permanently revoked
 *   2. Local DB — connection row + cascade-deleted relay record
 *
 * Visual shape mirrors core-ui's `ConfirmDeleteSkillModal` — clean
 * title/description, no decorative avatars, rounded surface, footer
 * with destructive action on the right.
 */
export function DisconnectConfirmModal({
  open,
  onOpenChange,
  platform,
  displayName,
}: DisconnectConfirmModalProps) {
  const { disconnect, isPending } = useDisconnectConnectionUx();

  const handleConfirm = async (
    e: React.MouseEvent<HTMLButtonElement>,
  ) => {
    e.preventDefault();
    const result = await disconnect(platform, displayName);
    if (result?.localDeleted) onOpenChange(false);
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Disconnect {displayName}?</AlertDialogTitle>
        </AlertDialogHeader>
        <AlertDialogDescription>
          The stored credential will be revoked from your One vault and
          this connection will be removed from your dashboard. To reconnect,
          you&rsquo;ll need to re-authorize {displayName}.
        </AlertDialogDescription>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleConfirm}
            disabled={isPending}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {isPending ? "Disconnecting…" : "Disconnect"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
