import { StyleSheet, View, StatusBar, Image as ImgRN } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, Text } from "react-native-paper";
import { Canvas, Group, Image, SkSize, Skia, Path, SkPath, SkImage, BackdropBlur } from "@shopify/react-native-skia";
import { useSharedValue, useDerivedValue } from "react-native-reanimated";
import { useDrawContext } from "@/contexts/drawContext";
import { Menu } from "@/components/menu";
import { GestureDetector, usePanGesture, GestureHandlerRootView } from "react-native-gesture-handler";
import { useCallback, useEffect, useState } from "react";
import { useUploadImage } from "@/hooks/images";
import { pathToPoints, skImageToMedia } from "@/utils/form";
import { API_BASE_URL } from "@/utils/request";

const defaultImage = require("../assets/images/background-image.png") as number;

type DrawnPath = {
  path: SkPath;
  isFill: boolean;
};

export default function HomeScreen() {
  const { mode, setMode, tool, setTool } = useDrawContext();

  const [paths, setPaths] = useState<DrawnPath[]>([]);
  const [polygonPoints, setPolygonPoints] = useState<{ x: number; y: number }[]>([]);
  const [skImage, setSkImage] = useState<SkImage | null>(null);

  const canvasSize = useSharedValue<SkSize>({ width: 0, height: 0 });
  const imageWidth = useSharedValue(0);
  const imageHeight = useSharedValue(0);
  const imageXOffset = useSharedValue(0);
  const imageYOffset = useSharedValue(0);
  const canvasImageRatio = useSharedValue(1);
  const menuHeight = useSharedValue(0);
  const menuWidth = useSharedValue(0);

  const currentPathBuilder = useSharedValue(Skia.PathBuilder.Make());
  const currentPath = useSharedValue<SkPath>(Skia.Path.Make());

  const uploadImageMutation = useUploadImage();

  const savePath = useCallback((newPath: SkPath, isFill: boolean) => {
    setPaths((prevPaths) => [...prevPaths, { path: newPath, isFill }]);
  }, []);

  const buildPolygonPath = useCallback((points: { x: number; y: number }[]) => {
    const builder = Skia.PathBuilder.Make();
    points.forEach((point, index) => {
      if (index === 0) {
        builder.moveTo(point.x, point.y);
      } else {
        builder.lineTo(point.x, point.y);
      }
    });
    if (points.length >= 3) {
      builder.close();
    }
    return builder.build();
  }, []);

  const canvasToImagePoints = useCallback((path: SkPath) => {
    return pathToPoints(path).map(({ x, y }) => ({
      x: ((x - imageXOffset.value) / canvasImageRatio.value) - 60,
      y: ((y - imageYOffset.value) / canvasImageRatio.value) - menuHeight.value,
    }));
  }, [canvasImageRatio, imageXOffset, imageYOffset]);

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
    const areasToSave = [...paths];
    if (polygonPoints.length >= 3) {
      areasToSave.push({ path: buildPolygonPath(polygonPoints), isFill: false });
    }
    const areas = areasToSave.map(({ path, isFill }) => ({
      area_coordinates: canvasToImagePoints(path),
      is_fill: isFill,
      intensity: isFill ? 0 : 3,
    }));

    const img = await skImageToMedia(skImage);

    uploadImageMutation.mutate({
      image: img,
      areas: areas,
    },
    {
      onSuccess: (result) => {
        setPaths([]);
        setPolygonPoints([]);
        currentPath.value = Skia.Path.Make();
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
    enabled: tool === "draw" || tool === "createPolygon",
    onBegin: ({ x, y }) => {
      const xClamped = Math.max(
        imageXOffset.value,
        Math.min(x, imageXOffset.value + imageWidth.value)
      );

      const yClamped = Math.max(
        imageYOffset.value,
        Math.min(y, imageYOffset.value + imageHeight.value)
      );

      if (tool === "createPolygon") {
        const point = { x: xClamped, y: yClamped };
        const nextPoints = [...polygonPoints, point];
        setPolygonPoints(nextPoints);
        currentPath.value = buildPolygonPath(nextPoints);
        return;
      }

      currentPathBuilder.value.reset();
      currentPathBuilder.value.moveTo(xClamped, yClamped);
      currentPath.value = currentPathBuilder.value.build();
    },
    onUpdate: ({ x, y }) => {
      if (tool !== "draw") return;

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
      if (tool !== "draw") return;

      currentPathBuilder.value.close();
      const finishedPath = currentPathBuilder.value.build();
      savePath(finishedPath, true);
      currentPathBuilder.value.reset();
      currentPath.value = Skia.Path.Make();
    },
  })

  const handleDelete = () => {
    setPaths([]);
    setPolygonPoints([]);
    currentPath.value = Skia.Path.Make();
  };

  const handleToolChange = (nextTool: typeof tool) => {
    if (tool === "createPolygon" && nextTool !== "createPolygon") {
      if (nextTool !== "delete" && polygonPoints.length >= 3) {
        savePath(buildPolygonPath(polygonPoints), false);
      }
      setPolygonPoints([]);
      currentPath.value = Skia.Path.Make();
    }
    setTool(nextTool);
  };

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
              {paths.filter(({ isFill }) => !isFill).map(({ path }, index) => (
                <Group clip={path} key={index}>
                  <BackdropBlur blur={9} />
                </Group>
              ))}
              {polygonPoints.length >= 3 && (
                <Group clip={currentPath.value}>
                  <BackdropBlur blur={9} />
                </Group>
              )}
              {paths.filter(({ isFill }) => isFill).map(({ path }, index) => (
                <Path key={index} path={path} style="fill" color="#000" />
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
          <View style={{ alignItems: "center" }} onLayout={(event) => {
            const { height } = event.nativeEvent.layout;
            menuHeight.value = height;
          }}>
            <Menu
              onSave={onSave}
              onDelete={handleDelete}
              onToolChange={handleToolChange}
            />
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
