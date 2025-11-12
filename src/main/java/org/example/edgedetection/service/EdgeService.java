package org.example.edgedetection.service;

import org.bytedeco.javacpp.BytePointer;
import org.bytedeco.opencv.opencv_core.Mat;
import org.bytedeco.opencv.opencv_core.Size;
import org.springframework.stereotype.Service;

import static org.bytedeco.opencv.global.opencv_core.*;
import static org.bytedeco.opencv.global.opencv_imgcodecs.IMREAD_COLOR;
import static org.bytedeco.opencv.global.opencv_imgcodecs.imdecode;
import static org.bytedeco.opencv.global.opencv_imgcodecs.imencode;
import static org.bytedeco.opencv.global.opencv_imgproc.*;

@Service
public class EdgeService {

    public enum Algorithm {
        CANNY, LAPLACIAN, SOBEL, SCHARR
    }

    public record EdgeParams(
            Integer lowThreshold,
            Integer highThreshold,
            Integer kernelSize,
            Boolean applyGaussianBlur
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
        };
    }

    private Mat prepareGray(byte[] imageBytes, boolean blur) {
        Mat buf = new Mat(1, imageBytes.length, CV_8U, new BytePointer(imageBytes));
        Mat src = imdecode(buf, IMREAD_COLOR);
        if (src == null || src.empty()) {
            buf.release();
            throw new IllegalArgumentException("Görsel okunamadı.");
        }
        Mat gray = new Mat();
        cvtColor(src, gray, COLOR_BGR2GRAY);
        if (blur) {
            GaussianBlur(gray, gray, new Size(3, 3), 0);
        }
        src.release();
        buf.release();
        return gray;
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

        Mat gray = null;
        Mat edges = null;
        try {
            gray = prepareGray(imageBytes, params.blurEnabled(true));
            edges = new Mat();
            Canny(gray, edges, low, high);
            return encodePng(edges);
        } finally {
            if (edges != null) edges.release();
            if (gray != null) gray.release();
        }
    }

    private byte[] applyLaplacian(byte[] imageBytes, EdgeParams params) {
        int k = params.resolvedKernelSize(3);

        Mat gray = null, lap16 = null, absDst = null;
        try {
            gray = prepareGray(imageBytes, params.blurEnabled(true));
            lap16 = new Mat();
            Laplacian(gray, lap16, CV_16S, k, 1, 0, BORDER_DEFAULT);
            absDst = new Mat();
            convertScaleAbs(lap16, absDst);
            return encodePng(absDst);
        } finally {
            if (absDst != null) absDst.release();
            if (lap16 != null) lap16.release();
            if (gray != null) gray.release();
        }
    }

    private byte[] applySobel(byte[] imageBytes, EdgeParams params) {
        int k = params.resolvedKernelSize(3);
        Mat gray = null, gradX = null, gradY = null, absX = null, absY = null, combined = null;
        try {
            gray = prepareGray(imageBytes, params.blurEnabled(true));
            gradX = new Mat();
            gradY = new Mat();
            Sobel(gray, gradX, CV_16S, 1, 0, k, 1, 0, BORDER_DEFAULT);
            Sobel(gray, gradY, CV_16S, 0, 1, k, 1, 0, BORDER_DEFAULT);
            absX = new Mat();
            absY = new Mat();
            convertScaleAbs(gradX, absX);
            convertScaleAbs(gradY, absY);
            combined = new Mat();
            addWeighted(absX, 0.5, absY, 0.5, 0, combined);
            return encodePng(combined);
        } finally {
            if (combined != null) combined.release();
            if (absY != null) absY.release();
            if (absX != null) absX.release();
            if (gradY != null) gradY.release();
            if (gradX != null) gradX.release();
            if (gray != null) gray.release();
        }
    }

    private byte[] applyScharr(byte[] imageBytes, EdgeParams params) {
        Mat gray = null, gradX = null, gradY = null, absX = null, absY = null, combined = null;
        try {
            gray = prepareGray(imageBytes, params.blurEnabled(true));
            gradX = new Mat();
            gradY = new Mat();
            Scharr(gray, gradX, CV_16S, 1, 0, 1, 0, BORDER_DEFAULT);
            Scharr(gray, gradY, CV_16S, 0, 1, 1, 0, BORDER_DEFAULT);
            absX = new Mat();
            absY = new Mat();
            convertScaleAbs(gradX, absX);
            convertScaleAbs(gradY, absY);
            combined = new Mat();
            addWeighted(absX, 0.5, absY, 0.5, 0, combined);
            return encodePng(combined);
        } finally {
            if (combined != null) combined.release();
            if (absY != null) absY.release();
            if (absX != null) absX.release();
            if (gradY != null) gradY.release();
            if (gradX != null) gradX.release();
            if (gray != null) gray.release();
        }
    }
}
