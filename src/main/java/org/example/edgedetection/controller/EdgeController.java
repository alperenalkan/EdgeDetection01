package org.example.edgedetection.controller;

import org.example.edgedetection.service.EdgeService;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.bind.annotation.CrossOrigin;

@RestController
@RequestMapping("/api/edges")
@CrossOrigin(origins = {"http://localhost:5173", "http://127.0.0.1:5173"}, allowCredentials = "false")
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
            @RequestParam(value = "blur", required = false) Boolean blur
    ) {
        try {
            EdgeService.Algorithm alg = EdgeService.Algorithm.valueOf(algorithm.trim().toUpperCase());
            EdgeService.EdgeParams params = new EdgeService.EdgeParams(low, high, ksize, blur);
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
}
