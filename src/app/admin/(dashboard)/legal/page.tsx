import { redirect } from "next/navigation";

// Moved: old links and bookmarks land where it is now.
export default function Page() {
  redirect("/admin/imagenes-web?pagina=legal");
}
