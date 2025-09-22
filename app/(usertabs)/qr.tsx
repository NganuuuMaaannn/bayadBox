import { useState, useCallback } from "react";
import { StyleSheet, Text, View, TouchableOpacity } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";

export default function CameraScanner() {
  const [permission, requestPermission] = useCameraPermissions();
  const [scannedData, setScannedData] = useState<string | null>(null);
  const [isFocused, setIsFocused] = useState(false);

  // handle screen focus/unfocus
  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      return () => setIsFocused(false);
    }, [])
  );

  const handleBarcodeScanned = ({ type, data }: { type: string; data: string }) => {
    if (scannedData) return; // prevent multiple scans
    console.log(`Scanned [${type}]: ${data}`);
    setScannedData(data);
  };

  // Permission not loaded yet
  if (!permission) {
    return <View />;
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerText}>QR Scan</Text>
      </View>

      <View style={styles.container}>
        {/* If no permission */}
        {!permission.granted ? (
          <>
            <Text style={styles.permissionText}>
              We need your permission to use the camera
            </Text>
            <TouchableOpacity style={styles.rfidButton} onPress={requestPermission}>
              <Text style={styles.buttonText}>Grant Permission</Text>
            </TouchableOpacity>
          </>
        ) : (
          <>
            {/* Instruction */}
            <Text style={styles.instruction}>
              Scan the Jeepney’s QR code{"\n"}to Tap-In / Tap-Out
            </Text>

            {/* Scanner box */}
            <View style={styles.scannerBox}>
              {isFocused && (
                <CameraView
                  style={{ flex: 1 }} // fixes white screen
                  onBarcodeScanned={handleBarcodeScanned}
                  barcodeScannerSettings={{
                    barcodeTypes: ["qr"],
                  }}
                />
              )}
            </View>

            {/* QR Trips Info */}
            <Text style={styles.qrTrips}>QR Trips Days Left: 3 of 3</Text>

            {/* RFID Button */}
            <TouchableOpacity style={styles.rfidButton}>
              <Text style={styles.buttonText}>Request New RFID Card</Text>
            </TouchableOpacity>

            {/* Show scanned data */}
            {scannedData && (
              <Text style={styles.resultText}>Last Scanned: {scannedData}</Text>
            )}
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#F2F4F8",
  },
  container: {
    flex: 1,
    padding: 20,
  },
  header: {
    backgroundColor: "#5C2928",
    padding: 20,
    borderRadius: 10,
    margin: 16,
    justifyContent: "center",
    alignItems: "center",
  },
  headerText: {
    color: "white",
    fontSize: 16,
    fontWeight: "bold",
  },
  instruction: {
    textAlign: "center",
    marginTop: 25,
    fontSize: 20,
    fontWeight: "500",
    color: "#000",
  },
  scannerBox: {
    width: 250,
    height: 250,
    alignSelf: "center",
    marginVertical: 20,
    borderWidth: 2,
    borderColor: "#0066FF",
    borderRadius: 8,
    overflow: "hidden",
    backgroundColor: "#000", // ensures it's not white
  },
  qrTrips: {
    textAlign: "center",
    marginVertical: 8,
    fontSize: 12,
    color: "#333",
    fontWeight: "500",
  },
  rfidButton: {
    backgroundColor: "#5C2928",
    paddingVertical: 16,
    borderRadius: 8,
    alignItems: "center",
    width: "100%",
    marginTop: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  buttonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
  permissionText: {
    textAlign: "center",
    fontSize: 16,
    marginVertical: 20,
  },
  resultText: {
    textAlign: "center",
    marginBottom: 10,
    fontSize: 14,
    color: "#333",
    fontWeight: "500",
  },
});
