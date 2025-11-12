package org.example.edgedetection.service;

import java.io.FileNotFoundException;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import org.bytedeco.javacpp.BytePointer;
import org.bytedeco.opencv.opencv_core.Mat;
import org.bytedeco.opencv.opencv_core.MatVector;
import org.bytedeco.opencv.opencv_core.Point;
import org.bytedeco.opencv.opencv_core.Scalar;
import org.bytedeco.opencv.opencv_core.Size;
import org.bytedeco.opencv.opencv_dnn.Net;
import org.springframework.stereotype.Service;

import static org.bytedeco.opencv.global.opencv_core.*;
import static org.bytedeco.opencv.global.opencv_dnn.blobFromImage;
import static org.bytedeco.opencv.global.opencv_dnn.readNetFromCaffe;
import static org.bytedeco.opencv.global.opencv_imgcodecs.IMREAD_COLOR;
import static org.bytedeco.opencv.global.opencv_imgcodecs.imdecode;
import static org.bytedeco.opencv.global.opencv_imgcodecs.imencode;
import static org.bytedeco.opencv.global.opencv_imgproc.*;
import static org.bytedeco.opencv.global.opencv_imgproc.RETR_EXTERNAL;
import static org.bytedeco.opencv.global.opencv_imgproc.CHAIN_APPROX_SIMPLE;

@Service
public class EdgeService {

    private static final String DEFAULT_HED_PROTO = "models/hed/deploy.prototxt";
    private static final String DEFAULT_HED_WEIGHTS = "models/hed/hed_pretrained_bsds.caffemodel";
    private static final Object HED_NET_LOCK = new Object();

    public enum Algorithm {
        CANNY, LAPLACIAN, SOBEL, SCHARR, ML_HED
    }

    public record EdgeParams(
            Integer lowThreshold,
            Integer highThreshold,
            Integer kernelSize,
            Boolean applyGaussianBlur,
            Integer overlayMode,
            Float overlayOpacity,
            Integer overlayColorR,
            Integer overlayColorG,
            Integer overlayColorB,
            Boolean overlayThick,
            Boolean enableContours,
            Integer minContourArea,
            Integer contourColorR,
            Integer contourColorG,
            Integer contourColorB
    ) {
        public int resolvedKernelSize(int fallback) {
            int k = (kernelSize == null) ? fallback : Math.max(1, kernelSize);
            if (k % 2 == 0) {
                k += 1;
            }
            return k;
        }

        public boolean blurEnabled(boolean defaultValue) {
            return applyGaussianBlur == null ? defaultValue : applyGaussianBlur;
        }

        public OverlaySettings overlaySettings() {
            if (overlayMode == null || overlayMode == 0) {
                return new OverlaySettings(OverlayMode.NONE, 0f, null, overlayThick != null && overlayThick);
            }
            OverlayMode mode = OverlayMode.fromCode(overlayMode);
            float opacity = overlayOpacity == null ? 0.6f : Math.max(0f, Math.min(1f, overlayOpacity));
            int r = overlayColorR == null ? 0 : clampColor(overlayColorR);
            int g = overlayColorG == null ? 255 : clampColor(overlayColorG);
            int b = overlayColorB == null ? 255 : clampColor(overlayColorB);
            return new OverlaySettings(mode, opacity, new Scalar(b, g, r, 0), overlayThick != null && overlayThick);
        }

        private int clampColor(int value) {
            return Math.max(0, Math.min(255, value));
        }

        public ContourSettings contourSettings() {
            if (enableContours == null || !enableContours) {
                return new ContourSettings(false, 0, null);
            }
            int minArea = minContourArea != null ? Math.max(0, minContourArea) : 100;
            int r = contourColorR == null ? 255 : clampColor(contourColorR);
            int g = contourColorG == null ? 0 : clampColor(contourColorG);
            int b = contourColorB == null ? 0 : clampColor(contourColorB);
            return new ContourSettings(true, minArea, new Scalar(b, g, r, 0));
        }
    }

    public byte[] detect(byte[] imageBytes, Algorithm algorithm, EdgeParams params) {
        if (imageBytes == null || imageBytes.length == 0) {
            throw new IllegalArgumentException("Boş görsel verisi.");
        }
        return switch (algorithm) {
            case CANNY -> applyCanny(imageBytes, params);
            case LAPLACIAN -> applyLaplacian(imageBytes, params);
            case SOBEL -> applySobel(imageBytes, params);
            case SCHARR -> applyScharr(imageBytes, params);
            case ML_HED -> applyHed(imageBytes, params);
        };
    }

    private PreparedImage prepareImage(byte[] imageBytes, boolean blur) {
        Mat buf = null;
        Mat src = null;
        Mat gray = null;
        try {
            buf = new Mat(1, imageBytes.length, CV_8U, new BytePointer(imageBytes));
            src = imdecode(buf, IMREAD_COLOR);
            if (src == null || src.empty()) {
                throw new IllegalArgumentException("Görsel okunamadı.");
            }
            gray = new Mat();
            cvtColor(src, gray, COLOR_BGR2GRAY);
            if (blur) {
            GaussianBlur(gray, gray, new Size(3, 3), 0);
            }
            return new PreparedImage(src, gray);
        } catch (RuntimeException ex) {
            if (gray != null) gray.release();
            if (src != null) src.release();
            throw ex;
        } finally {
            if (buf != null) buf.release();
        }
    }

    private byte[] encodePng(Mat mat) {
        BytePointer encoded = new BytePointer();
        try {
            imencode(".png", mat, encoded);
            byte[] out = new byte[(int) encoded.limit()];
            encoded.get(out);
            return out;
        } finally {
            encoded.deallocate();
        }
    }

    private byte[] applyCanny(byte[] imageBytes, EdgeParams params) {
        int low = params.lowThreshold != null ? params.lowThreshold : 100;
        int high = params.highThreshold != null ? params.highThreshold : 200;

        if (low < 0 || high <= 0 || high <= low) {
            throw new IllegalArgumentException("Canny eşikleri geçersiz (low < high ve her ikisi de >= 0 olmalı).");
        }

        try (PreparedImage image = prepareImage(imageBytes, params.blurEnabled(true))) {
            Mat edges = new Mat();
            try {
                Canny(image.gray(), edges, low, high);
                return renderWithOverlay(edges, image, params.overlaySettings(), params.contourSettings());
            } finally {
                edges.release();
            }
        }
    }

    private byte[] applyLaplacian(byte[] imageBytes, EdgeParams params) {
        int k = params.resolvedKernelSize(3);

        try (PreparedImage image = prepareImage(imageBytes, params.blurEnabled(true))) {
            Mat lap16 = new Mat();
            Mat absDst = new Mat();
            try {
                Laplacian(image.gray(), lap16, CV_16S, k, 1, 0, BORDER_DEFAULT);
                convertScaleAbs(lap16, absDst);
                return renderWithOverlay(absDst, image, params.overlaySettings(), params.contourSettings());
            } finally {
                absDst.release();
                lap16.release();
            }
        }
    }

    private byte[] applySobel(byte[] imageBytes, EdgeParams params) {
        int k = params.resolvedKernelSize(3);

        try (PreparedImage image = prepareImage(imageBytes, params.blurEnabled(true))) {
            Mat gradX = new Mat();
            Mat gradY = new Mat();
            Mat absX = new Mat();
            Mat absY = new Mat();
            Mat combined = new Mat();
            try {
                Sobel(image.gray(), gradX, CV_16S, 1, 0, k, 1, 0, BORDER_DEFAULT);
                Sobel(image.gray(), gradY, CV_16S, 0, 1, k, 1, 0, BORDER_DEFAULT);
                convertScaleAbs(gradX, absX);
                convertScaleAbs(gradY, absY);
                addWeighted(absX, 0.5, absY, 0.5, 0, combined);
                return renderWithOverlay(combined, image, params.overlaySettings(), params.contourSettings());
            } finally {
                combined.release();
                absY.release();
                absX.release();
                gradY.release();
                gradX.release();
            }
        }
    }

    private byte[] applyScharr(byte[] imageBytes, EdgeParams params) {
        try (PreparedImage image = prepareImage(imageBytes, params.blurEnabled(true))) {
            Mat gradX = new Mat();
            Mat gradY = new Mat();
            Mat absX = new Mat();
            Mat absY = new Mat();
            Mat combined = new Mat();
            try {
                Scharr(image.gray(), gradX, CV_16S, 1, 0, 1, 0, BORDER_DEFAULT);
                Scharr(image.gray(), gradY, CV_16S, 0, 1, 1, 0, BORDER_DEFAULT);
                convertScaleAbs(gradX, absX);
                convertScaleAbs(gradY, absY);
                addWeighted(absX, 0.5, absY, 0.5, 0, combined);
                return renderWithOverlay(combined, image, params.overlaySettings(), params.contourSettings());
            } finally {
                combined.release();
                absY.release();
                absX.release();
                gradY.release();
                gradX.release();
            }
        }
    }

    private byte[] applyHed(byte[] imageBytes, EdgeParams params) {
        try (PreparedImage image = prepareImage(imageBytes, false)) {
            Mat blob = null;
            Mat hedRaw = null;
            Mat hedReshaped = null;
            Mat hedNormalized = new Mat();
            Mat hed8u = new Mat();
            try {
                int width = image.color().cols();
                int height = image.color().rows();

                blob = blobFromImage(
                        image.color(),
                        1.0,
                        new Size(width, height),
                        new Scalar(104.00698793, 116.66876762, 122.67891434, 0),
                        false,
                        false,
                        CV_32F
                );
                Net hedNet = HedModelHolder.getNet();
                synchronized (HED_NET_LOCK) {
                    hedNet.setInput(blob);
                    hedRaw = hedNet.forward().clone();
                }

                int dims = hedRaw.dims();
                if (dims == 4) {
                    hedReshaped = hedRaw.reshape(1, hedRaw.size(2));
                } else if (dims == 3) {
                    hedReshaped = hedRaw.reshape(1, hedRaw.size(1));
                } else {
                    hedReshaped = hedRaw.reshape(1, hedRaw.rows());
                }

                normalize(hedReshaped, hedNormalized, 0.0, 1.0, NORM_MINMAX, -1, null);
                hedNormalized.convertTo(hed8u, CV_8U, 255.0, 0.0);
                return renderWithOverlay(hed8u, image, params.overlaySettings(), params.contourSettings());
            } finally {
                if (blob != null) blob.release();
                if (hedRaw != null) hedRaw.release();
                if (hedReshaped != null && hedReshaped != hedRaw) hedReshaped.release();
                hedNormalized.release();
                hed8u.release();
            }
        }
    }

    private byte[] renderWithOverlay(Mat edgeMat, PreparedImage image, OverlaySettings overlaySettings, ContourSettings contourSettings) {
        Mat color = image.color();
        Mat finalOutput = null;
        Mat baseMask = new Mat();
        Mat mask = new Mat();
        Mat overlay = null;
        Mat colorLayer = null;
        Mat blended = null;
        Mat output = null;
        Mat kernel = null;
        MatVector contours = null;
        Mat hierarchy = null;
        
        try {
            edgeMat.copyTo(baseMask);
            if (overlaySettings.thick()) {
                kernel = getStructuringElement(MORPH_RECT, new Size(3, 3));
                dilate(baseMask, baseMask, kernel);
            }
            threshold(baseMask, mask, 0, 255, THRESH_BINARY);

            Scalar overlayColor = overlaySettings.color() != null
                    ? overlaySettings.color()
                    : new Scalar(0, 255, 255, 0);

            if (overlaySettings.mode() == OverlayMode.OVERLAY) {
                overlay = color.clone();
                colorLayer = new Mat(color.size(), color.type(), overlayColor);
                blended = new Mat();
                addWeighted(colorLayer, overlaySettings.opacity(), overlay, 1.0 - overlaySettings.opacity(), 0, blended);
                blended.copyTo(overlay, mask);
                finalOutput = overlay;
            } else if (overlaySettings.mode() == OverlayMode.COLORIZED) {
                output = new Mat(color.size(), color.type(), new Scalar(0, 0, 0, 0));
                colorLayer = new Mat(color.size(), color.type(), overlayColor);
                colorLayer.copyTo(output, mask);
                finalOutput = output;
            } else {
                finalOutput = edgeMat.clone();
            }

            // Apply contour highlighting if enabled
            if (contourSettings.enabled() && finalOutput != null && color != null && !color.empty()) {
                finalOutput = applyContours(finalOutput, mask, contourSettings);
            }

            if (finalOutput == null) {
                finalOutput = overlaySettings.mode() == OverlayMode.NONE ? edgeMat : color.clone();
            }

            return encodePng(finalOutput);
        } finally {
            if (kernel != null) kernel.release();
            mask.release();
            baseMask.release();
            if (overlay != null && overlay != finalOutput) overlay.release();
            if (colorLayer != null) colorLayer.release();
            if (blended != null) blended.release();
            if (output != null && output != finalOutput) output.release();
            if (contours != null) contours.deallocate();
            if (hierarchy != null) hierarchy.release();
            if (finalOutput != null && finalOutput != edgeMat && finalOutput != overlay && finalOutput != output) {
                finalOutput.release();
            }
        }
    }

    private Mat applyContours(Mat image, Mat edgeMask, ContourSettings contourSettings) {
        if (!contourSettings.enabled() || contourSettings.color() == null) {
            return image;
        }

        MatVector contours = new MatVector();
        Mat hierarchy = new Mat();
        Mat result = image.clone();
        
        try {
            findContours(edgeMask, contours, hierarchy, RETR_EXTERNAL, CHAIN_APPROX_SIMPLE);
            
            int contourCount = (int) contours.size();
            Scalar contourColor = contourSettings.color();
            int minArea = contourSettings.minArea();
            
            for (int i = 0; i < contourCount; i++) {
                Mat contour = contours.get(i);
                double area = contourArea(contour);
                if (area >= minArea) {
                    drawContours(result, contours, i, contourColor, 2, LINE_8, hierarchy, 0, new Point());
                }
                contour.deallocate();
            }
            
            return result;
        } catch (Exception e) {
            if (result != image) result.release();
            return image;
        } finally {
            contours.deallocate();
            hierarchy.release();
        }
    }

    private enum OverlayMode {
        NONE,
        OVERLAY,
        COLORIZED;

        static OverlayMode fromCode(Integer code) {
            if (code == null) {
                return NONE;
            }
            return switch (code) {
                case 1 -> OVERLAY;
                case 2 -> COLORIZED;
                default -> NONE;
            };
        }
    }

    private record OverlaySettings(OverlayMode mode, float opacity, Scalar color, boolean thick) { }

    private record ContourSettings(boolean enabled, int minArea, Scalar color) { }

    private static final class PreparedImage implements AutoCloseable {
        private final Mat color;
        private final Mat gray;

        PreparedImage(Mat color, Mat gray) {
            this.color = color;
            this.gray = gray;
        }

        Mat color() {
            return color;
        }

        Mat gray() {
            return gray;
        }

        @Override
        public void close() {
            if (gray != null) {
                gray.release();
            }
            if (color != null) {
                color.release();
            }
        }
    }

    private static final class HedModelHolder {
        private static volatile Net NET;

        static Net getNet() {
            Net net = NET;
            if (net == null) {
                synchronized (HED_NET_LOCK) {
                    net = NET;
                    if (net == null) {
                        NET = net = load();
                    }
                }
            }
            if (net == null || net.empty()) {
                throw new IllegalStateException("HED modeli yüklenemedi.");
            }
            return net;
        }

        private static Net load() {
            String protoProp = System.getProperty("hed.proto");
            String weightsProp = System.getProperty("hed.weights");
            try {
                Path protoPath = resolveModelPath(protoProp, DEFAULT_HED_PROTO, "HED deploy prototxt");
                Path weightsPath = resolveModelPath(weightsProp, DEFAULT_HED_WEIGHTS, "HED Caffe weights");
                Net net = readNetFromCaffe(protoPath.toString(), weightsPath.toString());
                if (net == null || net.empty()) {
                    throw new IllegalStateException("HED modeli yüklenemedi.");
                }
                return net;
            } catch (IOException e) {
                throw new IllegalStateException("HED modeli yüklenemedi: " + e.getMessage(), e);
            }
        }

        private static Path resolveModelPath(String propertyPath, String resourcePath, String label) throws IOException {
            if (propertyPath != null && !propertyPath.isBlank()) {
                Path path = Path.of(propertyPath);
                if (!Files.exists(path)) {
                    throw new FileNotFoundException(label + " bulunamadı: " + path);
                }
                return path;
            }
            try (InputStream stream = EdgeService.class.getClassLoader().getResourceAsStream(resourcePath)) {
                if (stream == null) {
                    throw new FileNotFoundException(label + " için kaynak bulunamadı: " + resourcePath + ". Lütfen dosyayı indirin ve -Dhed.weights veya -Dhed.proto parametreleriyle yol belirtin.");
                }
                String suffix = resourcePath.substring(resourcePath.lastIndexOf('.'));
                Path tempFile = Files.createTempFile("hed-model-", suffix);
                Files.copy(stream, tempFile, StandardCopyOption.REPLACE_EXISTING);
                tempFile.toFile().deleteOnExit();
                return tempFile;
            }
        }
    }
}
