package org.example.edgedetection.controller;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.MultipartException;

@RestControllerAdvice
public class GlobalExceptionHandler {
	@ExceptionHandler({ IllegalArgumentException.class, MissingServletRequestParameterException.class })
	public ResponseEntity<String> handleBadRequest(Exception ex) {
		return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(ex.getMessage());
	}

	@ExceptionHandler({ MaxUploadSizeExceededException.class, MultipartException.class })
	public ResponseEntity<String> handleMultipart(Exception ex) {
		return ResponseEntity.status(HttpStatus.BAD_REQUEST).body("Dosya yükleme hatası: " + ex.getMessage());
	}

	@ExceptionHandler(Exception.class)
	public ResponseEntity<String> handleServer(Exception ex) {
		ex.printStackTrace();
		return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
				.body("Sunucu hatası: " + ex.getMessage());
	}
}
