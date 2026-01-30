package org.example.edgedetection.controller;

import java.io.ByteArrayOutputStream;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;
import org.example.edgedetection.service.EdgeService;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/edges")
@CrossOrigin(origins = {"http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:5174", "http://127.0.0.1:5174", "*"}, allowCredentials = "false")
public class EdgeController {

    private final EdgeService edgeService;

    public EdgeController(EdgeService edgeService) {
        this.edgeService = edgeService;
    }

    @PostMapping(
            value = "/detect",
            consumes = MediaType.MULTIPART_FORM_DATA_VALUE,
            produces = MediaType.IMAGE_PNG_VALUE
    )
    public ResponseEntity<?> detect(
            @RequestParam("file") MultipartFile file,
            @RequestParam("algorithm") String algorithm,
            @RequestParam(value = "low", required = false) Integer low,
            @RequestParam(value = "high", required = false) Integer high,
            @RequestParam(value = "ksize", required = false) Integer ksize,
            @RequestParam(value = "blur", required = false) Boolean blur,
            @RequestParam(value = "overlayMode", required = false) Integer overlayMode,
            @RequestParam(value = "overlayOpacity", required = false) Float overlayOpacity,
            @RequestParam(value = "overlayR", required = false) Integer overlayR,
            @RequestParam(value = "overlayG", required = false) Integer overlayG,
            @RequestParam(value = "overlayB", required = false) Integer overlayB,
            @RequestParam(value = "overlayThick", required = false) Boolean overlayThick,
            @RequestParam(value = "enableContours", required = false) Boolean enableContours,
            @RequestParam(value = "minContourArea", required = false) Integer minContourArea,
            @RequestParam(value = "contourR", required = false) Integer contourR,
            @RequestParam(value = "contourG", required = false) Integer contourG,
            @RequestParam(value = "contourB", required = false) Integer contourB
    ) {
        try {
            EdgeService.Algorithm alg = EdgeService.Algorithm.valueOf(algorithm.trim().toUpperCase());
            EdgeService.EdgeParams params = new EdgeService.EdgeParams(
                    low,
                    high,
                    ksize,
                    blur,
                    overlayMode,
                    overlayOpacity,
                    overlayR,
                    overlayG,
                    overlayB,
                    overlayThick,
                    enableContours,
                    minContourArea,
                    contourR,
                    contourG,
                    contourB
            );
            byte[] result = edgeService.detect(file.getBytes(), alg, params);
            return ResponseEntity.ok()
                    .contentType(MediaType.IMAGE_PNG)
                    .body(result);
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(ex.getMessage());
        } catch (Exception ex) {
            ex.printStackTrace();
            return ResponseEntity.status(500).body("Sunucu hatası: " + ex.getMessage());
        }
    }

    @PostMapping(
            value = "/detect/batch",
            consumes = MediaType.MULTIPART_FORM_DATA_VALUE,
            produces = "application/zip"
    )
    public ResponseEntity<?> detectBatch(
            @RequestParam("files") MultipartFile[] files,
            @RequestParam("algorithm") String algorithm,
            @RequestParam(value = "low", required = false) Integer low,
            @RequestParam(value = "high", required = false) Integer high,
            @RequestParam(value = "ksize", required = false) Integer ksize,
            @RequestParam(value = "blur", required = false) Boolean blur,
            @RequestParam(value = "overlayMode", required = false) Integer overlayMode,
            @RequestParam(value = "overlayOpacity", required = false) Float overlayOpacity,
            @RequestParam(value = "overlayR", required = false) Integer overlayR,
            @RequestParam(value = "overlayG", required = false) Integer overlayG,
            @RequestParam(value = "overlayB", required = false) Integer overlayB,
            @RequestParam(value = "overlayThick", required = false) Boolean overlayThick,
            @RequestParam(value = "enableContours", required = false) Boolean enableContours,
            @RequestParam(value = "minContourArea", required = false) Integer minContourArea,
            @RequestParam(value = "contourR", required = false) Integer contourR,
            @RequestParam(value = "contourG", required = false) Integer contourG,
            @RequestParam(value = "contourB", required = false) Integer contourB
    ) {
        if (files == null || files.length == 0) {
            return ResponseEntity.badRequest().body("En az bir dosya yükleyin.");
        }

        try (ByteArrayOutputStream baos = new ByteArrayOutputStream();
             ZipOutputStream zipOut = new ZipOutputStream(baos)) {

            EdgeService.Algorithm alg = EdgeService.Algorithm.valueOf(algorithm.trim().toUpperCase());
            EdgeService.EdgeParams params = new EdgeService.EdgeParams(
                    low,
                    high,
                    ksize,
                    blur,
                    overlayMode,
                    overlayOpacity,
                    overlayR,
                    overlayG,
                    overlayB,
                    overlayThick,
                    enableContours,
                    minContourArea,
                    contourR,
                    contourG,
                    contourB
            );

            Set<String> existingNames = new HashSet<>();
            for (MultipartFile file : files) {
                if (file.isEmpty()) {
                    continue;
                }
                byte[] result = edgeService.detect(file.getBytes(), alg, params);
                String entryName = deriveEntryName(file.getOriginalFilename());
                entryName = ensureUniqueName(entryName, existingNames);
                existingNames.add(entryName);
                ZipEntry entry = new ZipEntry(entryName);
                zipOut.putNextEntry(entry);
                zipOut.write(result);
                zipOut.closeEntry();
            }
            zipOut.finish();

            return ResponseEntity.ok()
                    .header("Content-Disposition", "attachment; filename=\"edges.zip\"")
                    .contentType(MediaType.parseMediaType("application/zip"))
                    .body(baos.toByteArray());
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(ex.getMessage());
        } catch (Exception ex) {
            ex.printStackTrace();
            return ResponseEntity.status(500).body("Sunucu hatası: " + ex.getMessage());
        }
    }

    private String deriveEntryName(String originalFilename) {
        if (originalFilename == null || originalFilename.isBlank()) {
            return "edge-" + UUID.randomUUID() + ".png";
        }
        String base = originalFilename;
        int dot = base.lastIndexOf('.');
        if (dot != -1) {
            base = base.substring(0, dot);
        }
        base = base.replaceAll("[^a-zA-Z0-9-_\\.]", "_");
        if (base.isBlank()) {
            base = "edge";
        }
        return base + "-edges.png";
    }

    private String ensureUniqueName(String name, Set<String> existing) {
        if (!existing.contains(name)) {
            return name;
        }
        String base = name;
        String ext = "";
        int dot = name.lastIndexOf('.');
        if (dot != -1) {
            base = name.substring(0, dot);
            ext = name.substring(dot);
        }
        int counter = 1;
        String candidate;
        do {
            candidate = base + "-" + counter++ + ext;
        } while (existing.contains(candidate));
        return candidate;
    }
}
