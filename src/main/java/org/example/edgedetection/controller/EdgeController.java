package org.example.edgedetection.controller;
import org.example.edgedetection.service.EdgeService;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/edges")
public class EdgeController {

    private final EdgeService edgeService = new EdgeService();

    @PostMapping(value="/canny", consumes = MediaType.MULTIPART_FORM_DATA_VALUE, produces = MediaType.IMAGE_PNG_VALUE)
    public ResponseEntity<?> canny(
            @RequestParam("file") MultipartFile file,
            @RequestParam(defaultValue = "100") int low,
            @RequestParam(defaultValue = "200") int high) throws Exception {
        try {
            byte[] result = edgeService.canny(file.getBytes(), low, high);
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

    @PostMapping(value="/laplacian", consumes = MediaType.MULTIPART_FORM_DATA_VALUE, produces = MediaType.IMAGE_PNG_VALUE)
    public ResponseEntity<?> laplacian(
            @RequestParam("file") MultipartFile file,
            @RequestParam(defaultValue = "3") int ksize) throws Exception {
        try {
            byte[] result = edgeService.laplacian(file.getBytes(), ksize);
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
