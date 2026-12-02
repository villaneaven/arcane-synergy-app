"use client";

import * as React from "react";
import { useSession } from "next-auth/react";
import { toast } from "sonner";

import { ButtonLoading } from "@/components/button-loading";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { API_BASE_URL } from "@/lib/api";

/**
 * "Delete" for the selected rows: asks for confirmation, then deletes them one
 * by one at `${API_BASE_URL}/api/${resource}/${id}`. Stops at the first
 * failure and leaves the selection as it was, so the user can retry.
 */
export function BulkDeleteButton({
  selectedIds,
  resource,
  noun,
  description,
  disabled = false,
  onDeleted,
}: {
  selectedIds: string[];
  /** API collection, e.g. "patients". */
  resource: string;
  /** Singular name for the dialog and messages, e.g. "patient". */
  noun: string;
  /** What else goes with the deleted rows. */
  description: string;
  disabled?: boolean;
  /** Called after every selected row was deleted; clear the selection and reload here. */
  onDeleted: () => void;
}) {
  const { data: session } = useSession();
  const [isDeleting, setIsDeleting] = React.useState(false);

  const handleDelete = async () => {
    const accessToken = (session as { access_token?: string })?.access_token;

    setIsDeleting(true);
    try {
      for (const id of selectedIds) {
        const response = await fetch(`${API_BASE_URL}/api/${resource}/${id}`, {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        });

        if (!response.ok) {
          throw new Error(`Failed to delete ${noun} ${id}`);
        }
      }

      onDeleted();
      toast.success(`Selected ${noun}(s) deleted successfully.`, {
        position: "top-center",
      });
    } catch (error) {
      console.error(`Error deleting ${noun}s:`, error);
      toast.error(`Failed to delete selected ${noun}(s). Try again later.`, {
        position: "top-center",
      });
    } finally {
      setIsDeleting(false);
    }
  };

  if (isDeleting) return <ButtonLoading />;

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          variant="destructive"
          disabled={selectedIds.length === 0 || disabled}
        >
          Delete
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent size="sm">
        <AlertDialogHeader>
          <AlertDialogTitle>Delete {noun}(s)?</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel variant="outline">Cancel</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={handleDelete}>
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
