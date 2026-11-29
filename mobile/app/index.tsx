import { StyleSheet, View, StatusBar, Image as ImgRN } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, Text } from "react-native-paper";
import { Canvas, Image, SkSize, Skia, Path, SkPath, SkImage } from "@shopify/react-native-skia";
import { useSharedValue, useDerivedValue } from "react-native-reanimated";
import { useDrawContext } from "@/contexts/drawContext";
import { Menu } from "@/components/menu";
import { GestureDetector, usePanGesture, GestureHandlerRootView } from "react-native-gesture-handler";
import { useCallback, useEffect, useState } from "react";
import { useUploadImage } from "@/hooks/images";
import { pathToPoints, skImageToMedia } from "@/utils/form";
import { API_BASE_URL } from "@/utils/request";

const defaultImage = require("../assets/images/background-image.png") as number;

export default function HomeScreen() {
  const { mode, setMode, tool } = useDrawContext();

  const [paths, setPaths] = useState<SkPath[]>([]);
  const [skImage, setSkImage] = useState<SkImage | null>(null);

  const canvasSize = useSharedValue<SkSize>({ width: 0, height: 0 });
  const imageWidth = useSharedValue(0);
  const imageHeight = useSharedValue(0);
  const imageXOffset = useSharedValue(0);
  const imageYOffset = useSharedValue(0);
  const canvasImageRatio = useSharedValue(1);

  const currentPathBuilder = useSharedValue(Skia.PathBuilder.Make());
  const currentPath = useSharedValue<SkPath>(Skia.Path.Make());

  const uploadImageMutation = useUploadImage();

  const savePath = useCallback((newPath: SkPath) => {
    setPaths((prevPaths) => [...prevPaths, newPath]);
  }, []);

  async function loadSkImage(source: string | number): Promise<SkImage | null> {
    try {
      const uri = typeof source === "string"
        ? source
        : ImgRN.resolveAssetSource(source)?.uri;
      if (!uri) return null;

      const response = await fetch(uri);
      if (!response.ok) {
        throw new Error(`Falha ao carregar imagem (${response.status})`);
      }
      const buffer = await response.arrayBuffer();
      const skData = Skia.Data.fromBytes(new Uint8Array(buffer));
      return Skia.Image.MakeImageFromEncoded(skData) ?? null;
    } catch (e) {
      console.error("Erro ao carregar imagem:", e);
      return null;
    }
  }

  const onSave = async () => {
    if (!skImage) return;
    const areas = paths.map(p => ({
      area_coordinates: pathToPoints(p),
      is_fill: true,
      intensity: 0
    }));

    const img = await skImageToMedia(skImage);

    uploadImageMutation.mutate({
      image: img,
      areas: areas,
    },
    {
      onSuccess: (result) => {
        setPaths([]);
        loadSkImage(`${API_BASE_URL}${result.data.url}`).then((loadedImg) => {
          if (loadedImg) {
            setSkImage(loadedImg);
          }
        });
      },
    }
  
    );
  };


  useEffect(() => {
    async function load() {
      const img = await loadSkImage(defaultImage);
      setSkImage(img);
    }
    load();
  }, []);

  useEffect(() => {
    if (tool === "delete") {
      setPaths([]);
    }
  }, [tool]);
  

  useDerivedValue(() => {
    if (!skImage) return;

    const { width, height } = canvasSize.value;

    if (width === 0 || height === 0) return;

    const realWidth = skImage.width();
    const realHeight = skImage.height();

    if (width / height > realWidth / realHeight) {
      canvasImageRatio.value = realHeight / height;

      const scaledWidth = (realWidth * height) / realHeight;
      imageXOffset.value = (width - scaledWidth) / 2;
      imageYOffset.value = 0;

      imageWidth.value = scaledWidth;
      imageHeight.value = height;
    } else {
      canvasImageRatio.value = realWidth / width;

      const scaledHeight = (realHeight * width) / realWidth;
      imageYOffset.value = (height - scaledHeight) / 2;
      imageXOffset.value = 0;

      imageWidth.value = width;
      imageHeight.value = scaledHeight;
    }
  });


  const drawGesture = usePanGesture({
    runOnJS: true,
    minDistance: 0,
    hitSlop: 0,
    enabled: tool === "draw",
    onBegin: ({ x, y }) => {
      const xClamped = Math.max(
        imageXOffset.value,
        Math.min(x, imageXOffset.value + imageWidth.value)
      );

      const yClamped = Math.max(
        imageYOffset.value,
        Math.min(y, imageYOffset.value + imageHeight.value)
      );

      currentPathBuilder.value.reset();
      currentPathBuilder.value.moveTo(xClamped, yClamped);
      currentPath.value = currentPathBuilder.value.build();
    },
    onUpdate: ({ x, y }) => {
      const xClamped = Math.max(
        imageXOffset.value,
        Math.min(x, imageXOffset.value + imageWidth.value)
      );

      const yClamped = Math.max(
        imageYOffset.value,
        Math.min(y, imageYOffset.value + imageHeight.value)
      );

      currentPathBuilder.value.lineTo(xClamped, yClamped);
      currentPath.value = currentPathBuilder.value.build();
    },
    onFinalize: () => {
      currentPathBuilder.value.close();
      const finishedPath = currentPathBuilder.value.build();
      savePath(finishedPath);
      currentPathBuilder.value.reset();
      currentPath.value = Skia.Path.Make();
    },
  })

  if (!skImage) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: "#212121" }}>
        <Text style={{ color: "#fff", textAlign: "center", marginTop: 30 }}>
          Carregando imagem...
        </Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#212121" }}>
      <StatusBar barStyle={"light-content"} />

      <View style={styles.containerImage}>
        <GestureHandlerRootView style={{ flex: 1 }}>
          <GestureDetector gesture={drawGesture}>
            <Canvas style={{ flex: 1 }} onSize={canvasSize}>
              <Image
                image={skImage}
                x={imageXOffset}
                y={imageYOffset}
                width={imageWidth}
                height={imageHeight}
              />
              {paths.map((path, index) => (
                <Path
                  key={index}
                  path={path}
                  style="fill"
                  color="#000"
                />
              ))}
              <Path path={currentPath} style="stroke" strokeWidth={4} color="#376070" />
            </Canvas>
          </GestureDetector>
        </GestureHandlerRootView>
      </View>

      <View style={{ zIndex: 10 }}>
        {mode === "selectImage" ? (
          <View style={{ alignItems: "center", padding: 16, gap: 8 }}>
            <Text style={{ color: "#fff" }}>Select an Image to Continue</Text>
            <Button onPress={() => setMode("view")} mode="outlined">
              Usar default
            </Button>
          </View>
        ) : (
          <View style={{ alignItems: "center" }}>
            <Menu onSave={onSave} />
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  containerImage: {
    flex: 1,
  },
});
