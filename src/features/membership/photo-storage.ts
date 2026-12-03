import { supabase } from "@/integrations/supabase/client";

const publicMemberPhotoMarker = "/storage/v1/object/public/member-photos/";

export function memberPhotoPath(photoValue: string | null, userId: string | null): string | null {
  if (!photoValue || !userId) return null;

  const markerIndex = photoValue.indexOf(publicMemberPhotoMarker);
  const candidate = markerIndex >= 0
    ? photoValue.slice(markerIndex + publicMemberPhotoMarker.length)
    : photoValue;

  let decodedPath = candidate;
  try {
    decodedPath = decodeURIComponent(candidate);
  } catch {
    return null;
  }

  const segments = decodedPath.split("/");
  if (segments[0] !== userId || segments.some((segment) => segment === ".." || segment === "")) return null;
  return decodedPath;
}

export async function loadMemberPhotoObjectUrl(photoValue: string | null, userId: string | null) {
  const path = memberPhotoPath(photoValue, userId);
  if (!path) return null;

  const { data, error } = await supabase.storage.from("member-photos").download(path);
  if (error || !data) return null;
  return URL.createObjectURL(data);
}