package org.example.edgedetection.service;

import org.bytedeco.javacpp.BytePointer;
import org.bytedeco.opencv.opencv_core.Mat;
import org.bytedeco.opencv.opencv_core.Size;

import static org.bytedeco.opencv.global.opencv_core.*;
import static org.bytedeco.opencv.global.opencv_imgcodecs.*;
import static org.bytedeco.opencv.global.opencv_imgproc.*;

public class EdgeService {

    public byte[] canny(byte[] imageBytes, int lowThresh, int highThresh) {
        if (imageBytes == null || imageBytes.length == 0) {
            throw new IllegalArgumentException("Boş görsel verisi.");
        }
        if (lowThresh < 0 || highThresh <= 0 || highThresh <= lowThresh) {
            throw new IllegalArgumentException("Canny eşikleri geçersiz (low < high ve her ikisi de >= 0 olmalı).");
        }

        Mat buf = null, src = null, gray = null, edges = null;
        BytePointer encoded = null;
        try {
            buf = new Mat(1, imageBytes.length, CV_8U, new BytePointer(imageBytes));
            src = imdecode(buf, IMREAD_COLOR);
            if (src == null || src.empty()) {
                throw new IllegalArgumentException("Görsel okunamadı.");
            }

            gray = new Mat();
            cvtColor(src, gray, COLOR_BGR2GRAY);
            GaussianBlur(gray, gray, new Size(3, 3), 0);

            edges = new Mat();
            Canny(gray, edges, lowThresh, highThresh);

            encoded = new BytePointer();
            imencode(".png", edges, encoded);
            byte[] out = new byte[(int) encoded.limit()];
            encoded.get(out);
            return out;
        } finally {
            if (encoded != null) encoded.deallocate();
            if (edges != null) edges.release();
            if (gray != null) gray.release();
            if (src != null) src.release();
            if (buf != null) buf.release();
        }
    }

    public byte[] laplacian(byte[] imageBytes, int ksize) {
        if (imageBytes == null || imageBytes.length == 0) {
            throw new IllegalArgumentException("Boş görsel verisi.");
        }

        int k = Math.max(1, ksize);
        if (k % 2 == 0) k += 1;

        Mat buf = null, src = null, gray = null, lap16 = null, absDst = null;
        BytePointer encoded = null;
        try {
            buf = new Mat(1, imageBytes.length, CV_8U, new BytePointer(imageBytes));
            src = imdecode(buf, IMREAD_COLOR);
            if (src == null || src.empty()) {
                throw new IllegalArgumentException("Görsel okunamadı.");
            }

            gray = new Mat();
            cvtColor(src, gray, COLOR_BGR2GRAY);
            GaussianBlur(gray, gray, new Size(3, 3), 0);

            lap16 = new Mat();
            Laplacian(gray, lap16, CV_16S, k, 1, 0, BORDER_DEFAULT);

            absDst = new Mat();
            convertScaleAbs(lap16, absDst);

            encoded = new BytePointer();
            imencode(".png", absDst, encoded);
            byte[] out = new byte[(int) encoded.limit()];
            encoded.get(out);
            return out;
        } finally {
            if (encoded != null) encoded.deallocate();
            if (absDst != null) absDst.release();
            if (lap16 != null) lap16.release();
            if (gray != null) gray.release();
            if (src != null) src.release();
            if (buf != null) buf.release();
        }
    }
}
