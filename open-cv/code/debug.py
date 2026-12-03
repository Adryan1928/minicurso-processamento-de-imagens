
import cv2
import numpy as np
from pathlib import Path
from typing import List

from .utils import imload, AreaDataFormat


def save_image(name: str, image: np.ndarray, output_dir: Path):
    path = output_dir / f"{name}.png"
    if image.ndim == 3 and image.shape[2] == 4:
        image = image[:, :, :3]

    cv2.imwrite(str(path), image)
    print(f"[SALVO] {path}")


def draw_fill_or_blur_debug(
    image: np.ndarray,
    areas: List[AreaDataFormat],
    output_dir: str = "debug_output",
):

    output_dir = Path(output_dir)
    output_dir.mkdir(parents=True, exist_ok=True)

    # --------------------------------------------------
    # ETAPA 1 - IMAGEM ORIGINAL
    # --------------------------------------------------

    image = imload(image)

    save_image("01_original", image, output_dir)

    # --------------------------------------------------
    # ETAPA 2 - CONVERSÃO PARA BGRA
    # --------------------------------------------------

    image = cv2.cvtColor(image, cv2.COLOR_BGR2BGRA)

    save_image("02_image_bgra", image, output_dir)

    scaleOfBlur = 3 * 2.8

    # --------------------------------------------------
    # ETAPA 3 - PROCESSAMENTO DAS REGIÕES
    # --------------------------------------------------

    for index, area in enumerate(areas, start=1):

        print(f"\n========== ÁREA {index} ==========")

        # Guarda o estado da imagem antes de processar
        image_before = image.copy()

        save_image(
            f"area_{index}_03_before",
            image_before,
            output_dir
        )

        # --------------------------------------------------
        # ETAPA 3.1 - COORDENADAS
        # --------------------------------------------------

        points = [
            (int(coord["x"]), int(coord["y"]))
            for coord in area.area_coordinates
        ]

        points_array = np.array(
            points,
            dtype=np.int32
        ).reshape((-1, 1, 2))

        print("Coordenadas:", points)
        print("Shape points_array:", points_array.shape)

        # Desenha apenas o contorno do polígono
        image_with_contour = image_before.copy()

        cv2.polylines(
            image_with_contour,
            [points_array],
            isClosed=True,
            color=(0, 255, 0, 255),
            thickness=2
        )

        save_image(
            f"area_{index}_04_contour",
            image_with_contour,
            output_dir
        )

        # --------------------------------------------------
        # ETAPA 3.2 - CRIAÇÃO DA MÁSCARA
        # --------------------------------------------------

        mask = np.zeros(
            image.shape[:2],
            dtype=np.uint8
        )

        print("Shape da máscara:", mask.shape)
        print("Valores antes:", np.unique(mask))

        save_image(
            f"area_{index}_05_mask_empty",
            mask,
            output_dir
        )

        # Preenche o polígono na máscara
        cv2.fillPoly(
            mask,
            [points_array],
            255
        )

        print("Valores depois:", np.unique(mask))
        print("Pixels brancos:", np.count_nonzero(mask == 255))
        print("Pixels pretos:", np.count_nonzero(mask == 0))

        save_image(
            f"area_{index}_06_mask",
            mask,
            output_dir
        )

        # --------------------------------------------------
        # ETAPA 3.3 - VISUALIZAÇÃO DA MÁSCARA SOBRE A IMAGEM
        # --------------------------------------------------

        mask_bgr = cv2.cvtColor(
            mask,
            cv2.COLOR_GRAY2BGR
        )

        overlay = image_before[:, :, :3].copy()

        # Pinta a região da máscara de vermelho
        overlay[mask == 255] = (0, 0, 255)

        # Combina a imagem original com a máscara colorida
        overlay = cv2.addWeighted(
            image_before[:, :, :3],
            0.7,
            overlay,
            0.3,
            0
        )

        save_image(
            f"area_{index}_07_mask_overlay",
            overlay,
            output_dir
        )

        # Também salva a máscara em 3 canais
        save_image(
            f"area_{index}_08_mask_bgr",
            mask_bgr,
            output_dir
        )

        # --------------------------------------------------
        # ETAPA 3.4 - FILL OU BLUR
        # --------------------------------------------------

        if area.is_fill:

            print("Modo: FILL")

            # Preenchimento azul opaco
            cv2.fillPoly(
                image,
                [points_array],
                color=(255, 0, 0, 255)
            )

            save_image(
                f"area_{index}_09_fill_result",
                image,
                output_dir
            )

        else:

            print("Modo: BLUR")

            # Calcula a intensidade
            intensity = (
                area.intensity * scaleOfBlur
                if area.intensity is not None
                else scaleOfBlur * 3
            )

            print("Sigma:", intensity)

            # --------------------------------------------------
            # ETAPA 3.5 - DESFOQUE DA IMAGEM INTEIRA
            # --------------------------------------------------

            blurred = cv2.GaussianBlur(
                image,
                (151, 151),
                sigmaX=intensity,
                sigmaY=intensity
            )

            save_image(
                f"area_{index}_09_full_blurred",
                blurred,
                output_dir
            )

            # --------------------------------------------------
            # ETAPA 3.6 - APLICAÇÃO DA MÁSCARA
            # --------------------------------------------------

            condition = mask[..., None] == 255

            print("Shape da condição:", condition.shape)
            print("Shape da imagem:", image.shape)
            print("Shape da imagem blurred:", blurred.shape)

            # Visualização da seleção booleana
            condition_image = (
                condition[:, :, 0].astype(np.uint8) * 255
            )

            save_image(
                f"area_{index}_10_condition",
                condition_image,
                output_dir
            )

            # Aplica o desfoque somente dentro da máscara
            image = np.where(
                condition,
                blurred,
                image
            )

            save_image(
                f"area_{index}_11_masked_blur",
                image,
                output_dir
            )

        # --------------------------------------------------
        # ETAPA 3.7 - COMPARAÇÃO ANTES E DEPOIS
        # --------------------------------------------------

        save_image(
            f"area_{index}_12_before_comparison",
            image_before,
            output_dir
        )

        save_image(
            f"area_{index}_13_after_comparison",
            image,
            output_dir
        )

    # --------------------------------------------------
    # ETAPA 4 - CONVERSÃO FINAL
    # --------------------------------------------------

    image = np.clip(
        image[..., :3],
        0,
        255
    ).astype(np.uint8)

    save_image(
        "14_final_result",
        image,
        output_dir
    )

    print("\n========== PROCESSAMENTO FINALIZADO ==========")
    print(f"Imagens disponíveis em: {output_dir.resolve()}")

    return image
