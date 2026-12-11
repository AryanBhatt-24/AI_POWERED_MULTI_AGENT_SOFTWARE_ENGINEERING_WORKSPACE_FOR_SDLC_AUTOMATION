package com.example.Authify.Controller;

import java.io.IOException;
import java.util.List;
import java.util.Map;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.security.core.Authentication;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.multipart.MultipartFile;

// Frontend ki request ko AI engine (Python) tak pahunchata hai
@RestController
public class ProjectController {

    private final RestClient aiEngine;

    public ProjectController(@Value("${ai.engine.url:http://localhost:8000}") String url) {
        this.aiEngine = RestClient.builder()
                .baseUrl(url)
                .requestFactory(new SimpleClientHttpRequestFactory())
                .build();
    }

    @PostMapping("/projects")
    public ResponseEntity<String> start(
            @RequestParam("user_input") String userInput,
            @RequestParam(value = "files", required = false) List<MultipartFile> files,
            Authentication authentication) throws IOException {

        MultiValueMap<String, Object> body = new LinkedMultiValueMap<>();
        body.add("user_input", userInput);

        if (files != null) {
            for (MultipartFile file : files) {
                body.add("files", new ByteArrayResource(file.getBytes()) {
                    @Override
                    public String getFilename() {
                        return file.getOriginalFilename();
                    }
                });
            }
        }

        return forward("/projects", MediaType.MULTIPART_FORM_DATA, body, authentication);
    }

    @PostMapping("/projects/{projectId}/review")
    public ResponseEntity<String> review(
            @PathVariable String projectId,
            @RequestBody Map<String, String> request,
            Authentication authentication) {

        return forward("/projects/" + projectId + "/review", MediaType.APPLICATION_JSON, request, authentication);
    }

    private ResponseEntity<String> forward(String path, MediaType type, Object body, Authentication authentication) {
        try {
            String json = aiEngine.post()
                    .uri(path)
                    .header("X-User", authentication.getName())
                    .contentType(type)
                    .body(body)
                    .retrieve()
                    .body(String.class);
            return ResponseEntity.ok().contentType(MediaType.APPLICATION_JSON).body(json);
        } catch (RestClientResponseException e) {
            return ResponseEntity.status(e.getStatusCode())
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(e.getResponseBodyAsString());
        } catch (RestClientException e) {
            return ResponseEntity.status(HttpStatus.BAD_GATEWAY)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body("{\"message\":\"Could not connect to the AI engine\"}");
        }
    }
}
