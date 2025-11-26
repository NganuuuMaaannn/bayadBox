import { Alert } from "react-native";
import { readAsStringAsync } from "expo-file-system/legacy";
import { decode } from "base64-arraybuffer";
import { supabase } from "@/supabase/supabaseClient";

export default async function postLoginSetup(userId: string, profile: any) {
  try {
    if (!profile) return;

    // Driver setup
    if (profile.plateNumber) {
      let licenseUrl: string | null = null;

      if (profile.plateImage) {
        const base64 = await readAsStringAsync(profile.plateImage, { encoding: "base64" });
        const arrayBuffer = decode(base64);
        const fileName = `${userId}/license.jpg`;

        const { error: storageError } = await supabase.storage
          .from("plates") // you can rename bucket if needed
          .upload(fileName, arrayBuffer, { contentType: "image/jpeg", upsert: true });
        if (storageError) throw storageError;

        const { data: publicUrlData } = supabase.storage.from("plates").getPublicUrl(fileName);
        licenseUrl = publicUrlData?.publicUrl ?? null;
      }

      // Ensure row exists (UPSERT)
      const { error: insertError } = await supabase.from("drivers").upsert([{
        driver_id: userId,
        first_name: profile.firstName,
        last_name: profile.lastName,
        email: profile.email,
        plate_no: profile.plateNumber,
        license_no: profile.licenseNumber,
        license_image_url: licenseUrl,
        capacity_max: profile.capacity_max,
        puv_type: profile.puv_type,
        created_at: new Date().toISOString(),
      }], { onConflict: "driver_id" });

      if (insertError) throw insertError;

      console.log("Driver profile setup completed:", userId);
    }

    // Commuter setup (if needed)
    else {
      let idUrl: string | null = null;

      if (profile.idType && profile.idType !== "Regular" && profile.idImage) {
        const base64 = await readAsStringAsync(profile.idImage, { encoding: "base64" });
        const arrayBuffer = decode(base64);
        const safeType = profile.idType.replace(/\s+/g, "_");
        const fileName = `${userId}/${safeType}.jpg`;

        const { error: storageError } = await supabase.storage
          .from("ids")
          .upload(fileName, arrayBuffer, { contentType: "image/jpeg", upsert: true });
        if (storageError) throw storageError;

        const { data: publicUrlData } = supabase.storage.from("ids").getPublicUrl(fileName);
        idUrl = publicUrlData?.publicUrl ?? null;
      }

      const { error: insertError } = await supabase.from("commuters").upsert([{
        commuter_id: userId,
        first_name: profile.firstName,
        last_name: profile.lastName,
        email: profile.email,
        id_type: profile.idType ?? "Regular",
        id_image_url: idUrl,
        created_at: new Date().toISOString(),
      }], { onConflict: "commuter_id" });

      if (insertError) throw insertError;

      console.log("Commuter profile setup completed:", userId);
    }
  } catch (err) {
    console.error("postLoginSetup error:", err);
    if (err instanceof Error) {
      Alert.alert("Profile setup failed", err.message);
    } else {
      Alert.alert("Profile setup failed", "Something went wrong.");
    }
    throw err;
  }
}
