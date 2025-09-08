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
    console.log(`Scanned [${type}]: ${data}`);
    setScannedData(data);
  };

  // Permission not loaded yet
  if (!permission) {
    return <View />;
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerText}>QR Scan</Text>
      </View>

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
                style={StyleSheet.absoluteFillObject}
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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F2F4F8",
  },
  header: {
    backgroundColor: "#6E1E1E",
    padding: 12,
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
    width: 250,   // 👈 change size
    height: 250,  // 👈 change size
    alignSelf: "center",
    marginVertical: 20,
    borderWidth: 2,
    borderColor: "#0066FF", // blue like your screenshot
    borderRadius: 8,
    overflow: "hidden",
    backgroundColor: "#fff",
  },
  qrTrips: {
    textAlign: "center",
    marginVertical: 8,
    fontSize: 12,
    color: "#333",
    fontWeight: "500",
  },
  rfidButton: {
    backgroundColor: "#6E1E1E",
    paddingVertical: 14,
    borderRadius: 6,
    alignItems: "center",
    marginHorizontal: 40,
    marginTop: 10,
    marginBottom: 10,
  },
  buttonText: {
    color: "white",
    fontWeight: "bold",
    fontSize: 14,
  },
  permissionText: {
    textAlign: "center",
    fontSize: 16,
    marginVertical: 20,
  },
  resultText: {
    textAlign: "center",
    marginBottom: 20,
    fontSize: 12,
    color: "#333",
  },
});
